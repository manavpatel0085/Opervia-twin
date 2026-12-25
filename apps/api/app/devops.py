from .auth import *
import httpx, json

router = APIRouter()
names = [
    "Source",
    "Build",
    "Test",
    "Security scan",
    "Docker build",
    "Deployment",
    "Health verification",
]
logs = [
    "Checked out branch",
    "Compiled storefront",
    "All tests passed",
    "No high severity findings",
    "Image built",
    "Updated service",
    "GET /health returned 200",
]


class Release(BaseModel):
    repo: str = Field(min_length=1, max_length=100)
    branch: str = Field(min_length=1, max_length=100)
    target: str = Field(pattern="^(staging|production|development)$")
    scenario: str = Field(pattern="^(success|failure|approval)$")


@router.post("/deployments")
def launch(d: Release, c: Context = C):
    c.demo()
    c.can("deploy")
    key = add(c.db, deployments, workspace=c.w, status="Running", **d.model_dump())
    run = add(c.db, runs, workspace=c.w, deployment=key)
    for i, name in enumerate(names):
        add(
            c.db,
            stages,
            run=run,
            name=name,
            position=i,
            status="Waiting",
            log="Queued",
            duration=0,
        )
    c.log("Simulated deployment", d.repo)
    return {"id": key}


def finish_due(c):
    for key in c.db.scalars(
        select(deployments.c.id)
        .filter_by(workspace=c.w, status="Running")
        .where(deployments.c.created < now() - 2)
    ).all():
        advance(c.db, c.w, key)


def advance(db, w, key):
    d = one(db, deployments, id=key, workspace=w)
    require(d, "Deployment not found", 404)
    run = one(db, runs, deployment=key)
    elapsed = now() - run.created
    state = "Succeeded"
    for i in range(7):
        stat, log = "Waiting", "Queued"
        if state == "Succeeded":
            if i == 5 and d.scenario == "approval" and not run.approved:
                stat = state = "Awaiting approval"
                log = "Approve staging promotion to continue"
            elif elapsed <= i:
                stat = state = "Running"
                log = "Executing stage…"
            elif i == 2 and d.scenario == "failure":
                stat = state = "Failed"
                log = "Checkout test expected 200 and received 500. Check payment integration before retry."
            else:
                stat = "Passed"
                log = logs[i]
        db.execute(
            stages.update()
            .filter_by(run=run.id, position=i)
            .values(status=stat, log=log, duration=int(stat in ["Passed", "Failed"]))
        )
    if d.status != state:
        db.execute(deployments.update().filter_by(id=key).values(status=state))
        add(
            db,
            records["logs"],
            workspace=w,
            title=d.repo + " · " + state,
            status="Error" if state == "Failed" else "Info",
            data={"deployment": key},
        )
    return {
        **d,
        "status": state,
        "stages": db.execute(
            select(stages).filter_by(run=run.id).order_by(stages.c.position)
        )
        .mappings()
        .all(),
    }


@router.get("/pipelines/{key}")
def pipeline(key: str, c: Context = C):
    return advance(c.db, c.w, key)


@router.post("/pipelines/{key}/approve")
def approve(key: str, c: Context = C):
    c.demo()
    c.can("deploy")
    d = c.get(deployments, key)
    require(d.status == "Awaiting approval")
    c.db.execute(runs.update().filter_by(deployment=key).values(approved=True))
    c.log("Approved simulated deployment", key)
    return advance(c.db, c.w, key)


@router.post("/containers/{key}/toggle")
def toggle(key: str, c: Context = C):
    c.demo()
    c.can("deploy")
    t = records["containers"]
    v = c.get(t, key)
    status = "Stopped" if v.status == "Running" else "Running"
    c.db.execute(t.update().filter_by(id=key).values(status=status))
    add(
        c.db,
        records["logs"],
        workspace=c.w,
        title=v.title + " · " + status,
        status="Info",
        data={"container": key},
    )
    c.log("Simulated container " + status)
    return {"status": status}


class Plan(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    config: dict


@router.post("/plans")
def plan(d: Plan, c: Context = C):
    c.can("design")
    buckets = d.config.get("resource", {})
    require(
        isinstance(buckets, dict)
        and set(buckets) == {"aws_s3_bucket"}
        and set(d.config) == {"resource"},
        "Only S3 resource drafts are supported",
        422,
    )
    values = buckets["aws_s3_bucket"]
    import re

    require(
        isinstance(values, dict) and 0 < len(values) <= 20, "Provide 1–20 buckets", 422
    )
    for k, v in values.items():
        require(
            re.fullmatch("[a-z][a-z0-9_]{0,49}", k)
            and isinstance(v, dict)
            and set(v) == {"bucket"}
            and isinstance(v["bucket"], str)
            and re.fullmatch("[a-z][a-z0-9-]{1,61}[a-z0-9]", v["bucket"]),
            "Use a simple S3 name and a bucket field only",
            422,
        )
    key = add(c.db, plans, workspace=c.w, status="Review", **d.model_dump())
    c.log("Terraform draft", d.name)
    return {"id": key, "creates": len(values)}


@router.post("/plans/{key}/approve")
def review(key: str, c: Context = C):
    c.can("deploy")
    p = c.get(plans, key)
    require(p.status == "Review", "Already reviewed", 409)
    c.db.execute(plans.update().filter_by(id=key).values(status="Approved draft"))
    add(
        c.db,
        executions,
        workspace=c.w,
        plan=key,
        log="Static review approved. No provider executed.",
    )
    c.log("Approved draft", p.name)
    return {"ok": True}


@router.get("/github")
def github(branch: str = "", c: Context = C):
    c.can("deploy")
    require(c.user.verified and not c.user.guest)
    repo = json.loads(os.getenv("GITHUB_REPOSITORIES", "{}")).get(c.w)
    token = os.getenv("GITHUB_TOKEN")
    require(
        repo and token, "Configure a server token and workspace repository first", 503
    )
    try:
        with httpx.Client(
            base_url="https://api.github.com/repos/" + repo + "/",
            headers={"Authorization": "Bearer " + token},
            timeout=10,
        ) as gh:

            def fetch(path, **args):
                return gh.get(path, params=args).raise_for_status().json()

            return {
                "repo": repo,
                "release": approved_workflow(c),
                "branches": [b["name"] for b in fetch("branches")],
                "commits": [
                    {"sha": v["sha"][:8], "date": v["commit"]["author"]["date"]}
                    for v in fetch("commits", **({"sha": branch} if branch else {}))
                ],
                "runs": [
                    {
                        "name": r["name"],
                        "branch": r["head_branch"],
                        "result": r["conclusion"] or r["status"],
                    }
                    for r in fetch(
                        "actions/runs", **({"branch": branch} if branch else {})
                    )["workflow_runs"]
                ],
            }
    except httpx.HTTPError:
        raise HTTPException(
            502, "GitHub unavailable. Check repository and token permissions."
        )


def approved_workflow(c):
    rule = json.loads(os.getenv("GITHUB_RELEASES", "{}")).get(c.w)
    if (
        c.space.source != "aws"
        or not c.user.verified
        or not rule
        or not os.getenv("GITHUB_DISPATCH_TOKEN")
    ):
        return None
    return dict(workflow=int(rule["workflow"]), branch=rule["branch"])


@router.post("/github/dispatch")
def dispatch(d: Confirm, c: Context = C):
    c.can("deploy")
    c.account()
    rule = approved_workflow(c)
    repo = json.loads(os.getenv("GITHUB_REPOSITORIES", "{}")).get(c.w)
    require(repo and rule, "No approved release workflow", 403)
    expected = f"RUN {repo} {rule['workflow']} {rule['branch']}"
    require(
        d.confirm == expected, "Confirmation must match the configured workflow", 422
    )
    c.log("Release requested", expected)
    c.db.commit()
    try:
        response = httpx.post(
            f"https://api.github.com/repos/{repo}/actions/workflows/{rule['workflow']}/dispatches",
            headers={"Authorization": "Bearer " + os.environ["GITHUB_DISPATCH_TOKEN"]},
            json={"ref": rule["branch"]},
            timeout=12,
        )
        response.raise_for_status()
    except httpx.HTTPError:
        c.log("Release unconfirmed", expected)
        c.db.commit()
        raise HTTPException(
            502, "Dispatch not confirmed. Check Actions before retrying."
        )
    c.log("Workflow dispatch accepted", expected)
    return {"accepted": True}
