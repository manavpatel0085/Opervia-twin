"""Check the Vercel guest-only configuration without PostgreSQL credentials."""
import os
import sys
from pathlib import Path
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "apps/api"))
for name in ("DATABASE_URL", "POSTGRES_URL", "SUPABASE_DB_URL"):
    os.environ.pop(name, None)
os.environ["VERCEL"] = "1"
from main import app

with TestClient(app, base_url="https://example.org", headers={"x-opervia":"1"}) as c:
    probe = c.get("/api/v1/health")
    assert probe.status_code == 200 and probe.json()["status"] == "demo-only"
    assert c.get("/fastapi").json() == probe.json()
    assert c.get("/api").json()["health"] == "/api/v1/health"
    assert c.get("/api/v1/missing").status_code == 404
    assert c.get("/api/docs/oauth2-redirect").status_code == 200
    assert c.get("/api/v1/ready").status_code == 503
    for route in ("login", "register", "register/", "forgot"):
        assert c.post("/api/v1/auth/" + route, json={}).status_code == 403
    assert c.post("/api/v1/auth/demo",json={}).status_code == 200
    assert c.get("/api/v1/me").json()["temporary"]
    assert c.get("/api/v1/topology").json()["source"] == "demo"
    assert c.post("/api/v1/auth/logout",json={}).status_code == 200
    assert c.get("/api/v1/auth/session").json() is None
    from unittest.mock import patch
    from sqlalchemy.exc import SQLAlchemyError
    with patch("app.auth.engine.connect", side_effect=SQLAlchemyError()):
        assert c.get("/api/v1/health").status_code == 503
print("Guest-only checks passed")
