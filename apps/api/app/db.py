import os, time, uuid
from sqlalchemy import (
    create_engine,
    MetaData,
    Table,
    Column,
    String,
    Integer,
    JSON,
    Boolean,
    Float,
    ForeignKey,
    UniqueConstraint,
    event,
    select,
)
from sqlalchemy.orm import Session
from fastapi import HTTPException
from .connection import connection_url, private_schema


def uid():
    return str(uuid.uuid4())


def now():
    return int(time.time())


database_url = connection_url() or "sqlite:///opervia.db"
if database_url.startswith(("postgres://", "postgresql://")):
    database_url = "postgresql+psycopg://" + database_url.split("://", 1)[1]

# Use a provider's pooled URL without retaining a pool per serverless instance.
engine_options = {}
if os.getenv("VERCEL") and database_url.startswith("postgresql+psycopg://"):
    from sqlalchemy.pool import NullPool

    engine_options = {"poolclass": NullPool, "connect_args": {"prepare_threshold": None}}
app_schema = private_schema(database_url) if database_url.startswith("postgresql+") else None
if app_schema:
    engine_options["execution_options"] = {"schema_translate_map": {None: app_schema}}
engine = create_engine(database_url, pool_pre_ping=True, **engine_options)
if engine.dialect.name == "sqlite":

    @event.listens_for(engine, "connect")
    def configure(conn, _):
        conn.execute("PRAGMA foreign_keys=ON")
        conn.execute("PRAGMA busy_timeout=8000")


meta = MetaData()


def col(key, t=String, **kw):
    return Column(key, t, nullable=False, **kw)


def ref(target, name=None):
    return Column(
        name or target,
        String,
        ForeignKey(target + ".id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )


def table(name, *args):
    return Table(
        name,
        meta,
        col("id", primary_key=True, default=uid),
        col("created", Integer, default=now, index=True),
        *args,
    )


users = table(
    "users",
    col("email", unique=True),
    col("name"),
    col("password"),
    col("verified", Boolean, default=False),
    col("guest", Boolean, default=False),
    col("preferences", JSON, default=dict),
)
spaces = table(
    "workspaces",
    col("name"),
    col("source", default="demo"),
    col("external", default=uid),
)
roles = table("roles", col("name", unique=True))
permissions = table(
    "permissions",
    ref("roles", "role"),
    col("action"),
    UniqueConstraint("role", "action"),
)


def scoped(name, *args):
    return table(name, ref("workspaces", "workspace"), *args)


members = scoped(
    "members",
    ref("users", "user"),
    ref("roles", "role"),
    UniqueConstraint("workspace", "user"),
)
sessions = scoped(
    "sessions",
    ref("users", "user"),
    col("digest", unique=True),
    col("expires", Integer),
)
tokens = table(
    "tokens",
    col("email"),
    col("kind"),
    col("digest", unique=True),
    col("expires", Integer),
    col("data", JSON, default=dict),
)
audit = scoped("audit", col("actor"), col("action"), col("detail", default=""))
connections = scoped(
    "connections",
    col("arn"),
    col("region"),
    col("status"),
    col("updated", Integer, default=now),
    UniqueConstraint("workspace"),
)
resources = scoped(
    "resources",
    col("key"),
    col("name"),
    col("type", index=True),
    col("status"),
    col("region"),
    col("config", JSON),
    UniqueConstraint("workspace", "key"),
)
links = scoped(
    "relationships", ref("resources", "src"), ref("resources", "dst"), col("kind")
)
metrics = scoped(
    "metrics",
    ref("resources", "resource"),
    col("metric"),
    col("value", Float),
    col("stamp", Integer, index=True),
)
designs = scoped("designs", col("name"), UniqueConstraint("workspace", "name"))
versions = scoped(
    "versions",
    ref("designs", "design"),
    col("number", Integer),
    UniqueConstraint("design", "number"),
)
nodes = table(
    "nodes",
    ref("versions", "version"),
    col("key"),
    col("name"),
    col("type"),
    col("x", Float),
    col("z", Float),
    col("style", JSON, default=dict),
    UniqueConstraint("version", "key"),
)
edges = table(
    "edges", ref("versions", "version"), ref("nodes", "src"), ref("nodes", "dst")
)
incidents = scoped(
    "incidents", col("title"), col("severity"), col("assignee"), col("status")
)
events = scoped(
    "events", ref("incidents", "incident"), col("note"), col("actor"), col("status")
)
findings = scoped(
    "findings",
    col("resource"),
    col("title"),
    col("severity"),
    col("evidence"),
    col("impact"),
    col("fix"),
    col("status", default="Open"),
)
costs = scoped(
    "costs",
    col("service"),
    col("region"),
    col("day"),
    col("amount", Float),
    col("unit", default="USD"),
)
budgets = scoped(
    "budgets", col("name"), col("amount", Float), UniqueConstraint("workspace", "name")
)
deployments = scoped(
    "deployments",
    col("repo"),
    col("branch"),
    col("target"),
    col("scenario"),
    col("status"),
)
runs = scoped(
    "runs", ref("deployments", "deployment"), col("approved", Boolean, default=False)
)
stages = table(
    "stages",
    ref("runs", "run"),
    col("name"),
    col("position", Integer),
    col("status"),
    col("log"),
    col("duration", Integer),
)
plans = scoped("plans", col("name"), col("config", JSON), col("status"))
executions = scoped("executions", ref("plans", "plan"), col("log"))


def record(name):
    return scoped(name, col("title"), col("status"), col("data", JSON, default=dict))


records = {
    k: record(k)
    for k in [
        "reports",
        "notifications",
        "recommendations",
        "logs",
        "simulations",
        "jobs",
        "containers",
        "alerts",
        "support",
    ]
}
rights = {
    "Owner": ["*"],
    "Administrator": [
        "team",
        "cloud",
        "design",
        "deploy",
        "security",
        "budget",
        "incident",
        "sync",
    ],
    "Cloud Engineer": ["design", "sync", "incident"],
    "DevOps Engineer": ["design", "deploy", "incident"],
    "Security Analyst": ["security", "incident"],
    "Viewer": [],
}


def seed_roles(db):
    for role, actions in rights.items():
        if not db.scalar(select(roles.c.id).where(roles.c.id == role)):
            db.execute(roles.insert().values(id=role, name=role))
            for action in actions:
                db.execute(permissions.insert().values(role=role, action=action))


def session():
    with Session(engine) as s:
        yield s
        s.commit()


def one(db, t, **where):
    return db.execute(select(t).filter_by(**where)).mappings().first()


def add(db, t, **kw):
    key = kw.pop("id", uid())
    db.execute(t.insert().values(id=key, **kw))
    return key


def require(ok, message="Permission denied", status=403):
    if not ok:
        raise HTTPException(status, message)


def rows(db, t, w, limit=500):
    return (
        db.execute(
            select(t)
            .where(t.c.workspace == w)
            .order_by(t.c.created.desc(), t.c.id)
            .limit(limit)
        )
        .mappings()
        .all()
    )
