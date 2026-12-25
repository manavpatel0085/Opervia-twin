from .auth import *
from fastapi import Query
from sqlalchemy import or_, cast

router = APIRouter()
tables = {
    **records,
    **{
        t.name: t
        for t in [
            audit,
            resources,
            links,
            metrics,
            versions,
            designs,
            incidents,
            events,
            findings,
            costs,
            budgets,
            deployments,
            runs,
            plans,
            executions,
            connections,
        ]
    },
}


def listing(table):
    def read(
        q: str = "",
        limit: int = Query(100, ge=1, le=500),
        offset: int = Query(0, ge=0),
        order: str = "created",
        asc: bool = False,
        c: Context = C,
    ):
        if table is deployments:
            from .devops import finish_due

            finish_due(c)
        if table in [audit, connections]:
            c.can("security" if table is audit else "cloud")
        stmt = select(table).filter_by(workspace=c.w)
        if q:
            stmt = stmt.where(
                or_(
                    *[
                        cast(col, String).icontains(q, autoescape=True)
                        for col in table.columns
                        if col.name not in ["workspace", "id"]
                    ]
                )
            )
        require(order in table.c, "Invalid sort column", 422)
        sort = table.c[order]
        return (
            c.db.execute(
                stmt.order_by(sort if asc else sort.desc(), table.c.id)
                .offset(offset)
                .limit(limit)
            )
            .mappings()
            .all()
        )

    return read


for key, t in tables.items():
    router.add_api_route("/" + key, listing(t), methods=["GET"], name="List " + key)


@router.get("/topology")
def topology(c: Context = C):
    items = rows(c.db, resources, c.w)
    return {
        "source": c.space.source,
        "items": items,
        "edges": rows(c.db, links, c.w),
        "truncated": len(items) == 500,
    }


class Style(BaseModel):
    scale: float = Field(ge=0.4, le=2, default=1)
    rotation: float = Field(ge=0, le=360, default=0)
    color: str = Field(pattern="^(#[0-9a-fA-F]{6})?$", default="")
    group: str = Field(max_length=36, default="")


class Node(BaseModel):
    style: Style = Field(default_factory=Style)
    id: str = Field(min_length=1, max_length=90)
    name: str = Field(min_length=1, max_length=80)
    type: str = Field(min_length=1, max_length=50)
    x: float = Field(ge=-100, le=100)
    z: float = Field(ge=-100, le=100)


class Graph(BaseModel):
    items: list[Node] = Field(max_length=200)
    edges: list[tuple[str, str]] = Field(max_length=500)


class Draft(Graph):
    name: str = Field(min_length=1, max_length=70)


@router.post("/designs")
def save(d: Draft, c: Context = C):
    c.can("design")
    db = c.db
    existing = one(db, designs, workspace=c.w, name=d.name)
    key = existing.id if existing else add(db, designs, workspace=c.w, name=d.name)
    n = (
        db.scalar(
            select(versions.c.number)
            .filter_by(design=key)
            .order_by(versions.c.number.desc())
        )
        or 0
    ) + 1
    v = add(db, versions, workspace=c.w, design=key, number=n)
    ids = {}
    for i in d.items:
        require(i.id not in ids, "Duplicate node", 422)
        ids[i.id] = add(db, nodes, version=v, key=i.id, **i.model_dump(exclude={"id"}))
    for a, b in d.edges:
        require(a in ids and b in ids and a != b, "Invalid connection", 422)
        add(db, edges, version=v, src=ids[a], dst=ids[b])
    c.log("Design saved", d.name)
    return {"id": v, "number": n}


@router.get("/versions/{key}", response_model=Graph)
def load(key: str, c: Context = C):
    c.get(versions, key)
    items = c.db.execute(select(nodes).filter_by(version=key)).mappings().all()
    mapping = {i.id: i.key for i in items}
    return {
        "items": [dict(i) | {"id": i.key} for i in items],
        "edges": [
            (mapping[e.src], mapping[e.dst])
            for e in c.db.execute(select(edges).filter_by(version=key))
        ],
    }


class Simulation(BaseModel):
    target: str
    scenario: str = Field(
        pattern="^(Outage|High CPU|Traffic surge|Network interruption|Zone outage|Deployment failure|Backup restore|Auto scaling|Recovery)$"
    )
    percent: int = Field(ge=1, le=100, default=100)


@router.post("/simulations")
def simulate(d: Simulation, c: Context = C):
    target = one(c.db, resources, workspace=c.w, key=d.target)
    require(target, "Unknown resource", 404)
    items = rows(c.db, resources, c.w)
    affected = {target.id}
    if d.scenario == "Zone outage":
        zone = target.config.get("zone")
        require(zone, "Select a resource with an availability zone", 422)
        affected.update(i.id for i in items if i.config.get("zone") == zone)
    links_ = rows(c.db, links, c.w)
    before = len(affected)
    if d.scenario in ["High CPU", "Traffic surge"] and d.percent < 70:
        links_ = []
    for _ in items:
        for link in links_:
            if link.src in affected:
                affected.add(link.dst)
    if d.scenario in ["Recovery", "Backup restore", "Auto scaling"]:
        affected.clear()
    tips = {
        "High CPU": "Inspect expensive requests and scale capacity gradually.",
        "Traffic surge": "Review load distribution and queue depth.",
        "Zone outage": "Validate failover capacity in another zone.",
        "Deployment failure": "Review the failed stage and revert to a known good release.",
        "Network interruption": "Verify routing and security rules before reconnecting.",
    }
    result = {
        **d.model_dump(),
        "timeline": [
            "T+0 · " + d.scenario,
            "T+1 · " + str(before) + " directly selected",
            "T+2 · " + str(len(affected)) + " potentially affected",
        ],
        "tip": tips.get(d.scenario, ""),
        "affected": [i.key for i in items if i.id in affected],
        "message": "Review downstream checks and fail over to a healthy replica."
        if affected
        else "Verify capacity and run health checks before sending traffic.",
    }
    if c.role != "Viewer":
        add(
            c.db,
            records["simulations"],
            workspace=c.w,
            title=d.scenario,
            status="Simulated",
            data=result,
        )
    return result


@router.post("/demo/reset")
def reset(d: Confirm, c: Context = C):
    c.demo()
    require(c.role == "Owner" and d.confirm == "RESET")
    from .seed import populate

    for table in [
        resources,
        incidents,
        costs,
        budgets,
        deployments,
        plans,
        findings,
        *records.values(),
    ]:
        c.db.execute(table.delete().filter_by(workspace=c.w))
    populate(c.db, c.w)
    c.log("Demo reset")
    return {"ok": True}
