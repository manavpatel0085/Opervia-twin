from .auth import *
from fastapi import BackgroundTasks
from datetime import datetime, timezone, timedelta
import boto3, json
from botocore.config import Config
from botocore.exceptions import ClientError, BotoCoreError

router = APIRouter()
options = Config(
    connect_timeout=4, read_timeout=10, retries={"max_attempts": 2, "mode": "standard"}
)


class Connection(BaseModel):
    arn: str = Field(
        pattern=r"^arn:aws:iam::[0-9]{12}:role/[A-Za-z0-9_+=,.@/-]{1,150}$"
    )
    region: str


def authorized(w, arn):
    return json.loads(os.getenv("AWS_WORKSPACE_ROLES", "{}")).get(w) == arn


def assume(w, external, arn, region):
    require(
        authorized(w, arn), "An operator must authorize this workspace and role first"
    )
    require(
        region in boto3.Session().get_available_regions("ec2"),
        "Invalid AWS region",
        422,
    )
    res = boto3.client("sts", region_name=region, config=options).assume_role(
        RoleArn=arn,
        RoleSessionName="opervia-view",
        ExternalId=external,
        DurationSeconds=3600,
    )["Credentials"]
    session = boto3.Session(
        region_name=region,
        aws_access_key_id=res["AccessKeyId"],
        aws_secret_access_key=res["SecretAccessKey"],
        aws_session_token=res["SessionToken"],
    )
    identity = session.client("sts", config=options).get_caller_identity()
    require(identity["Account"] == arn.split(":")[4], "Account mismatch")
    return session


def pages(client, operation, key, **params):
    if client.can_paginate(operation):
        for page in client.get_paginator(operation).paginate(**params):
            yield from page.get(key, [])
    else:
        yield from getattr(client, operation)(**params).get(key, [])


def discover(session, region, account):
    data = {}
    edges = []
    warnings = []
    samples = []
    issues = []
    cost = []
    limits = []

    def put(k, kind, name=None, status="Unknown", **cfg):
        data[k] = dict(
            key=k, type=kind, name=name or k, status=status, region=region, config=cfg
        )

    def attempt(section, action):
        try:
            action()
        except ClientError as e:
            warnings.append(section + " · " + e.response["Error"]["Code"])
        except BotoCoreError as e:
            warnings.append(section + " · " + type(e).__name__)

    def service(s):
        return session.client(s, config=options)

    def network():
        client = service("ec2")
        for v in pages(client, "describe_vpcs", "Vpcs"):
            put(v["VpcId"], "VPC", cidr=v["CidrBlock"])
        for v in pages(client, "describe_subnets", "Subnets"):
            k = v["SubnetId"]
            put(k, "Subnet", zone=v.get("AvailabilityZone"))
            edges.append((v["VpcId"], k, "contains"))

    def compute():
        for group in pages(service("ec2"), "describe_instances", "Reservations"):
            for i in group["Instances"]:
                k = i["InstanceId"]
                put(
                    k,
                    "EC2",
                    next(
                        (x["Value"] for x in i.get("Tags", []) if x["Key"] == "Name"), k
                    ),
                    i["State"]["Name"],
                    size=i.get("InstanceType"),
                    zone=i.get("Placement", {}).get("AvailabilityZone"),
                )
                if i.get("SubnetId"):
                    edges.append((i["SubnetId"], k, "contains"))
                for g in i.get("SecurityGroups", []):
                    edges.append((g["GroupId"], k, "protects"))

    def volumes():
        for v in pages(service("ec2"), "describe_volumes", "Volumes"):
            k = v["VolumeId"]
            put(
                k,
                "EBS",
                status=v["State"],
                zone=v["AvailabilityZone"],
                storageGB=v["Size"],
                encrypted=v.get("Encrypted"),
            )
            for a in v.get("Attachments", []):
                edges.append((a["InstanceId"], k, "attached disk"))
            if v.get("Encrypted") is False:
                issues.append(
                    (
                        k,
                        "Unencrypted volume",
                        "Medium",
                        "Encrypted = false",
                        "Data at rest lacks EBS encryption",
                        "Plan migration through an encrypted snapshot.",
                    )
                )

    def databases():
        for d in pages(service("rds"), "describe_db_instances", "DBInstances"):
            k = d["DBInstanceArn"]
            put(
                k,
                "RDS",
                d["DBInstanceIdentifier"],
                d["DBInstanceStatus"],
                engine=d.get("Engine"),
                zone=d.get("AvailabilityZone"),
            )
            for g in d.get("VpcSecurityGroups", []):
                edges.append((g["VpcSecurityGroupId"], k, "protects"))
            vpc = d.get("DBSubnetGroup", {}).get("VpcId")
            if vpc:
                edges.append((vpc, k, "contains"))
            if d.get("PubliclyAccessible") is True:
                issues.append(
                    (
                        k,
                        "Publicly addressable database",
                        "High",
                        "PubliclyAccessible = true",
                        "Public routing may expose the endpoint",
                        "Check subnet routing and restrict access.",
                    )
                )
            if d.get("StorageEncrypted") is False:
                issues.append(
                    (
                        k,
                        "Unencrypted database",
                        "High",
                        "StorageEncrypted = false",
                        "Stored data lacks RDS encryption",
                        "Plan an encrypted snapshot migration.",
                    )
                )
            if d.get("BackupRetentionPeriod") == 0:
                issues.append(
                    (
                        k,
                        "Automated backups disabled",
                        "Medium",
                        "Backup retention = 0",
                        "Point-in-time recovery may be unavailable",
                        "Review backup retention requirements.",
                    )
                )

    def functions():
        for f in pages(service("lambda"), "list_functions", "Functions"):
            k = f["FunctionArn"]
            put(
                k,
                "Lambda",
                f["FunctionName"],
                f.get("State", "Unknown"),
                runtime=f.get("Runtime"),
                memoryMB=f.get("MemorySize"),
            )
            for s in f.get("VpcConfig", {}).get("SubnetIds", []):
                edges.append((s, k, "configured subnet"))

    def balancers():
        for b in pages(service("elbv2"), "describe_load_balancers", "LoadBalancers"):
            if b["Type"] not in ("application", "network"):
                continue
            k = b["LoadBalancerArn"]
            put(
                k,
                "ALB" if b["Type"] == "application" else "NLB",
                b["LoadBalancerName"],
                b.get("State", {}).get("Code", "Unknown"),
                scheme=b.get("Scheme"),
            )
            for z in b.get("AvailabilityZones", []):
                if z.get("SubnetId"):
                    edges.append((z["SubnetId"], k, "configured subnet"))

    def fleets():
        for a in pages(
            service("autoscaling"), "describe_auto_scaling_groups", "AutoScalingGroups"
        ):
            k = a["AutoScalingGroupARN"]
            put(
                k,
                "AutoScaling",
                a["AutoScalingGroupName"],
                desired=a.get("DesiredCapacity"),
            )
            for i in a.get("Instances", []):
                edges.append((k, i["InstanceId"], "manages"))

    def groups():
        for g in pages(service("ec2"), "describe_security_groups", "SecurityGroups"):
            k = g["GroupId"]
            put(k, "SecurityGroup", g["GroupName"])
            for r in g.get("IpPermissions", []):
                if any(
                    x.get("CidrIp") == "0.0.0.0/0" or x.get("CidrIpv6") == "::/0"
                    for x in r.get("IpRanges", []) + r.get("Ipv6Ranges", [])
                ):
                    lo, hi = r.get("FromPort", 0), r.get("ToPort", 65535)
                    admin = (
                        r["IpProtocol"] == "-1"
                        or r["IpProtocol"] == "tcp"
                        and any(lo <= p <= hi for p in [22, 3389])
                    )
                    issues.append(
                        (
                            k,
                            "Internet-wide inbound rule",
                            "High" if admin else "Medium",
                            f"{r['IpProtocol']} {lo}-{hi} from all addresses",
                            "Broad access if routed publicly",
                            "Restrict permitted sources and ports.",
                        )
                    )

    def buckets():
        s = service("s3")
        for b in pages(s, "list_buckets", "Buckets"):
            k = b["Name"]
            put(k, "S3")
            data[k]["region"] = b.get("BucketRegion", "Unknown")

            def check():
                public = s.get_bucket_policy_status(Bucket=k)["PolicyStatus"][
                    "IsPublic"
                ]
                data[k]["config"]["publicPolicy"] = public
                if public:
                    issues.append(
                        (
                            k,
                            "Public bucket policy",
                            "High",
                            "IsPublic = true",
                            "Objects could be shared outside your account",
                            "Review policy and Block Public Access.",
                        )
                    )

            attempt("S3 policy " + k, check)

    def identity():
        for u in pages(service("iam"), "list_users", "Users"):
            put(u["UserId"], "IAM", u["UserName"])
            data[u["UserId"]]["region"] = "global"

    end = datetime.now(timezone.utc)

    def watch():
        cw = service("cloudwatch")
        for alarm in pages(cw, "describe_alarms", "MetricAlarms"):
            put(
                alarm["AlarmArn"], "CloudWatch", alarm["AlarmName"], alarm["StateValue"]
            )
        for k, v in data.items():
            if v["type"] != "EC2":
                continue
            for metric, stat in [
                ("CPUUtilization", "Average"),
                ("NetworkIn", "Sum"),
                ("NetworkOut", "Sum"),
            ]:
                points = cw.get_metric_statistics(
                    Namespace="AWS/EC2",
                    MetricName=metric,
                    Dimensions=[{"Name": "InstanceId", "Value": k}],
                    StartTime=end - timedelta(hours=24),
                    EndTime=end,
                    Period=3600,
                    Statistics=[stat],
                )["Datapoints"]
                for p in points:
                    samples.append(
                        (k, metric, int(p["Timestamp"].timestamp()), p[stat])
                    )

    def billing():
        ce = session.client("ce", region_name="us-east-1", config=options)
        params = dict(
            TimePeriod={
                "Start": str(end.date().replace(day=1)),
                "End": str(end.date() + timedelta(days=1)),
            },
            Granularity="DAILY",
            Metrics=["UnblendedCost"],
            GroupBy=[{"Type": "DIMENSION", "Key": x} for x in ["SERVICE", "REGION"]],
        )
        while True:
            res = ce.get_cost_and_usage(**params)
            for day in res["ResultsByTime"]:
                for g in day["Groups"]:
                    amt = g["Metrics"]["UnblendedCost"]
                    cost.append(
                        (
                            *g["Keys"],
                            day["TimePeriod"]["Start"],
                            float(amt["Amount"]),
                            amt["Unit"],
                        )
                    )
            if not res.get("NextPageToken"):
                break
            params["NextPageToken"] = res["NextPageToken"]

    def budget():
        for b in pages(
            session.client("budgets", region_name="us-east-1", config=options),
            "describe_budgets",
            "Budgets",
            AccountId=account,
        ):
            if (
                b.get("TimeUnit") == "MONTHLY"
                and b.get("BudgetLimit", {}).get("Unit") == "USD"
            ):
                limits.append((b["BudgetName"], float(b["BudgetLimit"]["Amount"])))

    for name, fn in [
        ("VPC", network),
        ("EC2", compute),
        ("Security groups", groups),
        ("S3", buckets),
        ("IAM", identity),
        ("CloudWatch", watch),
    ]:
        attempt(name, fn)
    if os.getenv("AWS_EXTENDED") == "1":
        for section, read in [
            ("EBS", volumes),
            ("RDS", databases),
            ("Lambda", functions),
            ("ELB", balancers),
            ("Auto Scaling", fleets),
        ]:
            attempt(section, read)
    if os.getenv("AWS_BILLING_ENABLED") == "1":
        attempt("Cost Explorer", billing)
        attempt("Budgets", budget)
    return data, edges, samples, issues, cost, limits, warnings


def run_sync(job):
    with Session(engine) as db:
        j = one(db, records["jobs"], id=job)
        if not j or j.status != "Queued":
            return
        w = j.workspace
        conn = one(db, connections, workspace=w)
        if not conn:
            return
        db.execute(records["jobs"].update().filter_by(id=job).values(status="Running"))
        db.commit()
        try:
            aws = assume(w, one(db, spaces, id=w).external, conn.arn, conn.region)
            data, edges, samples, issues, cost, limits, warnings = discover(
                aws, conn.region, conn.arn.split(":")[4]
            )
            if not db.scalar(
                select(connections.c.id).filter_by(id=conn.id).with_for_update()
            ):
                return
            status = "Partial" if warnings else "Synced"
            if warnings and not data:
                status = "Failed"
            else:
                for t in [
                    resources,
                    findings,
                    costs,
                    budgets,
                    records["recommendations"],
                ]:
                    db.execute(t.delete().filter_by(workspace=w))
                ids = {k: add(db, resources, workspace=w, **v) for k, v in data.items()}
                for a, b, kind in edges:
                    if a in ids and b in ids:
                        add(db, links, workspace=w, src=ids[a], dst=ids[b], kind=kind)
                for k, m, ts, v in samples:
                    add(
                        db,
                        metrics,
                        workspace=w,
                        resource=ids[k],
                        metric=m,
                        stamp=ts,
                        value=v,
                    )
                for k, title, sev, proof, impact, fix in issues:
                    add(
                        db,
                        findings,
                        workspace=w,
                        resource=k,
                        title=title,
                        severity=sev,
                        evidence=proof,
                        impact=impact,
                        fix=fix,
                    )
                for k, resource in data.items():
                    cpu = [
                        point[3]
                        for point in samples
                        if point[0] == k and point[1] == "CPUUtilization"
                    ]
                    reason = None
                    if resource["type"] == "EBS" and resource["status"] == "available":
                        reason = "Unattached volume. Verify ownership and backup policy before cleanup."
                    if len(cpu) >= 18 and max(cpu) < 10:
                        reason = "Low CPU across at least 18 hours. Review memory and longer-term demand before resizing."
                    if reason:
                        add(
                            db,
                            records["recommendations"],
                            workspace=w,
                            title=resource["name"],
                            status="Open",
                            data={"action": reason},
                        )
                for service, region, day, v, unit in cost:
                    add(
                        db,
                        costs,
                        workspace=w,
                        service=service,
                        region=region,
                        day=day,
                        amount=v,
                        unit=unit,
                    )
                for name, v in limits:
                    add(db, budgets, workspace=w, name=name, amount=v)
        except Exception as e:
            db.rollback()
            status = "Failed"
            warnings = [
                e.response["Error"]["Code"]
                if isinstance(e, ClientError)
                else type(e).__name__
            ]
        db.execute(
            connections.update()
            .filter_by(id=conn.id)
            .values(status=status, updated=now())
        )
        db.execute(
            records["jobs"]
            .update()
            .filter_by(id=job)
            .values(status=status, data={"warnings": warnings})
        )
        db.commit()


@router.post("/connections")
def connect(d: Connection, c: Context = C):
    c.can("cloud")
    require(c.space.source == "aws" and c.user.verified)
    require(
        authorized(c.w, d.arn),
        "Configure the workspace role allowlist on the server first",
    )
    require(
        d.region in boto3.Session().get_available_regions("ec2"), "Unknown region", 422
    )
    add(
        c.db,
        connections,
        workspace=c.w,
        **d.model_dump(),
        status="Pending verification",
    )
    c.log("Role configured")
    return {"ok": True}


@router.post("/connections/sync")
def sync(tasks: BackgroundTasks, c: Context = C):
    c.can("sync")
    require(one(c.db, connections, workspace=c.w), "Configure a role first", 400)
    job = add(
        c.db, records["jobs"], workspace=c.w, title="AWS discovery", status="Queued"
    )
    c.log("Sync requested")
    c.db.commit()
    if os.getenv("REDIS_URL"):
        import redis

        redis.from_url(os.environ["REDIS_URL"]).rpush("opervia-sync", job)
    else:
        tasks.add_task(run_sync, job)
    return {"id": job}


@router.post("/connections/disconnect")
def disconnect(c: Context = C):
    c.can("cloud")
    require(c.space.source == "aws")
    for t in [
        connections,
        resources,
        costs,
        findings,
        budgets,
        records["recommendations"],
        records["jobs"],
    ]:
        c.db.execute(t.delete().filter_by(workspace=c.w))
    c.log("Disconnected")
    return {"ok": True}
