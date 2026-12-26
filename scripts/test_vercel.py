"""Smoke-test the serverless entry point against a disposable local PostgreSQL."""
import os
import subprocess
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
os.environ.update(VERCEL="1", DATABASE_URL=server.get_uri())
subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=root, check=True)
from main import app

with TestClient(app, base_url="https://example.org") as client:
    assert client.get("/api/v1/health").json() == {"status": "ready"}
    assert client.get("/api/v1/ready").status_code == 200
    response = client.post("/api/v1/auth/demo", headers={"x-opervia": "1"})
    assert response.status_code == 200
    assert "secure" in response.headers["set-cookie"].lower()
    assert client.get("/api/v1/resources").status_code == 200
print("Vercel entry point, health check, secure demo session and inventory passed")
