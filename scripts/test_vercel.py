"""Smoke-test the serverless entry point against a disposable local PostgreSQL."""
import os
import subprocess
import secrets
import sys
import tempfile
from pathlib import Path

import pgserver
from fastapi.testclient import TestClient

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "apps" / "api"))
runtime = tempfile.mkdtemp(prefix="ot-pg-")
os.environ["XDG_RUNTIME_DIR"] = runtime
server = pgserver.get_server(runtime + "/data")
key = sys.argv[1] if len(sys.argv) > 1 else "DATABASE_URL"
assert key in {"DATABASE_URL", "POSTGRES_URL", "SUPABASE_DB_URL"}
for name in ("DATABASE_URL", "POSTGRES_URL", "SUPABASE_DB_URL", "OPERVIA_PRIVATE_SCHEMA"):
    os.environ.pop(name, None)
os.environ["VERCEL"] = "1"
os.environ[key] = server.get_uri()
if key == "SUPABASE_DB_URL":
    os.environ["OPERVIA_PRIVATE_SCHEMA"] = "1"
subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=root, check=True)
from main import app

from app.db import engine
from app.connection import private_schema
assert private_schema("postgresql://db.example.supabase.co/postgres") == "opervia_private"
if key == "SUPABASE_DB_URL":
    with engine.connect() as conn:
        assert conn.exec_driver_sql("SELECT to_regclass('public.users')").scalar() is None
        assert conn.exec_driver_sql("SELECT count(*) FROM opervia_private.roles").scalar() == 6

with TestClient(app, base_url="https://example.org") as client:
    assert client.get("/api/v1/health").json() == {"status": "ready"}
    assert client.get("/api/v1/ready").status_code == 200
    response = client.post("/api/v1/auth/demo", headers={"x-opervia": "1"})
    assert response.status_code == 200
    assert "secure" in response.headers["set-cookie"].lower()
    assert client.get("/api/v1/resources").status_code == 200
    client.headers["x-opervia"] = "1"
    credentials = {"email": "test@example.org", "password": secrets.token_urlsafe(20)}
    assert client.post("/api/v1/auth/register", json={
        **credentials, "name": "Test", "workspace": "Test"
    }).status_code == 200
    assert client.post("/api/v1/auth/logout", json={}).status_code == 200
    client.cookies.clear()
    assert client.post("/api/v1/auth/login", json=credentials).status_code == 200
    assert client.get("/api/v1/me").json()["user"]["guest"] is False
print("Vercel readiness, demo, inventory, registration and login passed")
