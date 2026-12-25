import csv, io, json, textwrap
from datetime import datetime, timezone
from reportlab.pdfgen.canvas import Canvas
from .ops import Message
from .data import tables
from .auth import *
from sqlalchemy import func

router = APIRouter()


def summary(c):
    def count(t, **kw):
        return c.db.scalar(
            select(func.count()).select_from(t).filter_by(workspace=c.w, **kw)
        )

    def total(field):
        return c.db.scalar(select(func.sum(field)).filter_by(workspace=c.w))

    return dict(
        resources=count(resources),
        healthy=count(resources, status="Healthy"),
        servers=count(
            resources,
            type="EC2",
            status="Healthy" if c.space.source == "demo" else "running",
        ),
        findings=count(findings, status="Open"),
        incidents=count(incidents) - count(incidents, status="Resolved"),
        deployments=count(deployments, status="Running"),
        spend=total(costs.c.amount),
        source=c.space.source,
    )


@router.get("/overview")
def overview(c: Context = C):
    from .devops import finish_due

    finish_due(c)
    return summary(c)


@router.post("/assistant")
def answer(d: Message, c: Context = C):
    q = d.message.lower()
    s = summary(c)
    ref = "resources"
    notes = {
        "ec2": "Virtual server. Inspect CPU and network activity before changing size.",
        "s3": "Object storage. Review public access settings and versioning.",
        "rds": "Managed database. Verify backups and encryption.",
        "lambda": "Runs code when triggered. Check timeouts and function errors.",
        "iam": "Controls permissions. Grant only the actions needed.",
        "vpc": "Private network. Review routing and subnet boundaries.",
    }
    item = next(
        (
            i
            for i in rows(c.db, resources, c.w)
            if i.name.lower() in q or i.type.lower() in q
        ),
        None,
    )
    if any(k in q for k in ["cost", "budget", "spend", "save"]):
        ref = "costs"
        top = c.db.execute(
            select(costs.c.service, func.sum(costs.c.amount))
            .filter_by(workspace=c.w)
            .group_by(costs.c.service)
            .order_by(func.sum(costs.c.amount).desc())
        ).first()
        msg = (
            f"Recorded spend is ${s['spend']:.2f}. {top[0]} leads at ${top[1]:.2f}. Review utilization before resizing."
            if top
            else "No billing samples available."
        )
    elif "secur" in q or "finding" in q:
        ref = "findings"
        msg = f"{s['findings']} open findings. " + " ".join(
            i.title + ". " + i.fix
            for i in rows(c.db, findings, c.w, 4)
            if i.status == "Open"
        )
    elif any(x in q for x in ["deploy", "pipeline", "log", "fail"]):
        ref = "logs"
        msg = "Inspect the first failed stage before retrying. " + " ".join(
            i.title for i in rows(c.db, records["logs"], c.w, 3)
        )
    elif any(x in q for x in ["cpu", "monitor", "health"]):
        ref = "metrics"
        peak = c.db.scalar(
            select(func.max(metrics.c.value)).filter_by(
                workspace=c.w, metric="CPUUtilization"
            )
        )
        msg = (
            f"Peak observed CPU was {peak:.1f}%. Compare with traffic before scaling."
            if peak is not None
            else "No CPU samples available."
        )
    elif "terraform" in q:
        ref = "plans"
        msg = (
            "Review this S3 draft in Automation. Choose a unique name first. "
            + json.dumps(
                {
                    "resource": {
                        "aws_s3_bucket": {
                            "storage": {"bucket": "replace-with-unique-name"}
                        }
                    }
                }
            )
        )
    elif item:
        adjacent = [
            e.dst if e.src == item.id else e.src
            for e in rows(c.db, links, c.w)
            if item.id in [e.src, e.dst]
        ]
        msg = (
            f"{item.name} · {item.status}. "
            + notes.get(item.type.lower(), "")
            + " Linked resources: "
            + (
                ", ".join(
                    i.name for i in rows(c.db, resources, c.w) if i.id in adjacent
                )
                or "unknown"
            )
        )
    else:
        msg = (
            f"{s['resources']} resources, {s['findings']} open findings and {s['incidents']} active incidents. "
            + ", ".join(i.name for i in rows(c.db, resources, c.w, 10))
            + ". Ask about a resource name, costs, security, CPU, deployments or Terraform."
        )
    return dict(
        answer=msg,
        reference=ref,
        source=c.space.source,
        generated=now(),
        method="Local rules",
    )


@router.post("/reports/{kind}/{fmt}")
def report(kind: str, fmt: str, days: int = 30, c: Context = C):
    require(
        kind
        in [
            "resources",
            "versions",
            "links",
            "metrics",
            "deployments",
            "findings",
            "incidents",
            "costs",
            "recommendations",
            "logs",
            "audit",
            "simulations",
            "events",
            "relationships",
        ]
        and kind in tables
        and fmt in ["csv", "json", "pdf"]
        and 1 <= days <= 3650,
        "Unsupported report",
        422,
    )
    if kind == "audit":
        c.can("security")
    t = tables[kind]
    stamp = now()
    data = [
        dict(r)
        for r in c.db.execute(
            select(t)
            .filter_by(workspace=c.w)
            .where(t.c.created >= stamp - days * 86400)
            .order_by(t.c.created.desc())
            .limit(5001)
        ).mappings()
    ]
    require(len(data) <= 5000, "Narrow the creation date filter", 422)
    title = "Opervia Twin / " + kind.title()
    header = dict(
        title=title,
        workspace=c.space.name,
        source="Simulated"
        if c.space.source == "demo"
        else "AWS workspace / stored records",
        generated=datetime.now(timezone.utc).isoformat(),
        filter=f"Created in last {days} days",
    )
    add(c.db, records["reports"], workspace=c.w, title=title, status=fmt, data=header)
    if fmt == "pdf":
        buf = io.BytesIO()
        pdf = Canvas(buf)
        y = 800
        for row in [header, *data]:
            for line in textwrap.wrap(
                "   ".join(
                    f"{k} = {v}"
                    for k, v in row.items()
                    if k != "workspace" or row is header
                ),
                99,
            ):
                if y < 45:
                    pdf.showPage()
                    y = 800
                pdf.setFont("Courier", 8)
                pdf.drawString(38, y, line)
                y -= 12
            y -= 10
        pdf.save()
        body = buf.getvalue()
    elif fmt == "csv":
        out = io.StringIO()
        writer = csv.writer(out)

        def safe(v):
            return (
                "'" + str(v)
                if str(v).lstrip().startswith(("=", "+", "-", "@"))
                else str(v)
            )

        for pair in header.items():
            writer.writerow(map(safe, pair))
        writer.writerow(t.columns.keys())
        for row in data:
            writer.writerow(map(safe, row.values()))
        body = out.getvalue()
    else:
        body = json.dumps(dict(header=header, rows=data))
    return Response(
        content=body,
        media_type={
            "csv": "text/csv",
            "pdf": "application/pdf",
            "json": "application/json",
        }[fmt],
        headers={"Content-Disposition": f'attachment; filename="{kind}.{fmt}"'},
    )


@router.post("/assistant/advice")
def advice(c: Context = C):
    import httpx

    c.account()
    endpoint = os.getenv("AI_COMPLETIONS_URL", "")
    require(
        c.w in os.getenv("AI_WORKSPACES", "").split(",")
        and endpoint.startswith("https://")
        and os.getenv("AI_MODEL")
        and os.getenv("AI_TOKEN"),
        "No provider configured for this workspace",
        503,
    )
    values = summary(c)
    payload = {
        "model": os.environ["AI_MODEL"],
        "messages": [
            {
                "role": "user",
                "content": "Give two concise, cautious operational recommendations based only on these aggregate counts. Do not infer causes. "
                + json.dumps(values),
            }
        ],
        "max_tokens": 220,
    }
    try:
        result = (
            httpx.post(
                endpoint,
                json=payload,
                headers={"Authorization": "Bearer " + os.environ["AI_TOKEN"]},
                timeout=15,
            )
            .raise_for_status()
            .json()
        )
        message = result["choices"][0]["message"]["content"]
        if not isinstance(message, str):
            raise ValueError()
    except (httpx.HTTPError, ValueError, IndexError, TypeError, KeyError):
        raise HTTPException(
            502, "Provider unavailable. Local explanations remain available."
        )
    c.log("Requested aggregate recommendations")
    return dict(
        answer=message[:3000],
        reference="overview",
        source=c.space.source,
        generated=now(),
        method="AI suggestion",
    )
