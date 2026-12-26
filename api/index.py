"""Vercel ASGI entry point. Static assets are served separately by Vercel."""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "apps" / "api"))

if not os.getenv("DATABASE_URL", "").startswith(
    ("postgres://", "postgresql://", "postgresql+psycopg://")
):
    raise RuntimeError("Configure a persistent PostgreSQL DATABASE_URL on Vercel")

os.environ["SECURE_COOKIE"] = "true"
os.environ["LOCAL_MAILBOX"] = "0"
if os.getenv("VERCEL_PROJECT_PRODUCTION_URL"):
    os.environ.setdefault("ORIGIN", "https://" + os.environ["VERCEL_PROJECT_PRODUCTION_URL"])

from app.main import app
