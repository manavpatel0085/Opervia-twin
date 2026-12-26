"""Check the Vercel guest-only configuration without PostgreSQL credentials."""
import os
import sys
from pathlib import Path
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "apps/api"))
os.environ.pop("DATABASE_URL", None)
os.environ["VERCEL"] = "1"
from main import app

with TestClient(app, base_url="https://example.org", headers={"x-opervia":"1"}) as c:
    assert c.get("/api/v1/health").json()["status"] == "demo-only"
    for route in ("login", "register", "register/", "forgot"):
        assert c.post("/api/v1/auth/" + route, json={}).status_code == 503
    assert c.post("/api/v1/auth/demo",json={}).status_code == 200
    assert c.get("/api/v1/me").json()["temporary"]
    assert c.get("/api/v1/topology").json()["source"] == "demo"
    assert c.post("/api/v1/auth/logout",json={}).status_code == 200
    assert c.get("/api/v1/auth/session").json() is None
print("Guest-only checks passed")
