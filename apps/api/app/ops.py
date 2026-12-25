from .auth import *
from sqlalchemy import func

router = APIRouter()


class Incident(BaseModel):
    title: str = Field(min_length=1, max_length=100)
    severity: str = Field(pattern="^(Low|Medium|High|Critical)$")
    assignee: str = Field(max_length=100)


class Event(BaseModel):
    note: str = Field(min_length=1, max_length=1000)
    status: str = Field(pattern="^(Open|Investigating|Mitigating|Resolved)$")
    assignee: str = Field(max_length=100)


@router.post("/incidents")
def incident(d: Incident, c: Context = C):
    c.can("incident")
    key = add(c.db, incidents, workspace=c.w, status="Open", **d.model_dump())
    c.log("Incident created", key)
    add(c.db, records["notifications"], workspace=c.w, title=d.title, status="Unread")
    return {"id": key}


@router.post("/incidents/{key}")
def update(key: str, d: Event, c: Context = C):
    c.can("incident")
    c.get(incidents, key)
    c.db.execute(
        incidents.update()
        .filter_by(id=key)
        .values(status=d.status, assignee=d.assignee)
    )
    add(
        c.db,
        events,
        workspace=c.w,
        incident=key,
        note=d.note,
        actor=c.user.name,
        status=d.status,
    )
    c.log("Incident " + d.status, key)
    return {"ok": True}


@router.post("/review/{kind}/{key}")
def review(kind: str, key: str, c: Context = C):
    require(kind in ["findings", "notifications", "recommendations"])
    c.can(
        {
            "findings": "security",
            "notifications": "incident",
            "recommendations": "budget",
        }[kind]
    )
    t = findings if kind == "findings" else records[kind]
    r = c.get(t, key)
    v = "Unread" if kind == "notifications" else "Open"
    status = "Reviewed" if r.status == v else v
    c.db.execute(t.update().filter_by(id=key).values(status=status))
    c.log(kind + " " + status, key)
    return {"ok": True}


class Limit(BaseModel):
    value: float = Field(gt=0, le=1e8)


@router.post("/alerts")
def threshold(d: Limit, c: Context = C):
    c.can("incident")
    require(d.value <= 100, "Enter a percentage", 422)
    count = c.db.scalar(
        select(func.count())
        .select_from(metrics)
        .filter_by(workspace=c.w, metric="CPUUtilization")
        .where(metrics.c.value > d.value)
    )
    title = f"{count} CPU samples above {d.value:g}%"
    add(
        c.db,
        records["alerts"],
        workspace=c.w,
        title=title,
        status="Warning" if count else "Clear",
        data={"threshold": d.value},
    )
    if count:
        add(c.db, records["notifications"], workspace=c.w, title=title, status="Unread")
    c.log("CPU threshold evaluated", title)
    return {"title": title}


@router.post("/budgets")
def budget(d: Limit, c: Context = C):
    c.can("budget")
    c.demo()
    c.db.execute(
        budgets.update().filter_by(workspace=c.w, name="Monthly").values(amount=d.value)
    )
    spend = c.db.scalar(select(func.sum(costs.c.amount)).filter_by(workspace=c.w)) or 0
    if spend > d.value:
        add(
            c.db,
            records["notifications"],
            workspace=c.w,
            title="Monthly budget exceeded",
            status="Unread",
        )
    c.log("Updated demo budget", str(d.value))
    return {"ok": True}


class Message(BaseModel):
    message: str = Field(min_length=2, max_length=1000)


@router.post("/support")
def support(d: Message, c: Context = C):
    c.account()
    key = add(
        c.db,
        records["support"],
        workspace=c.w,
        title="Support request",
        status="Open",
        data={"message": d.message, "author": c.user.name},
    )
    c.log("Internal support request", key)
    return {"id": key}
