"""Vercel ASGI entry point. Static assets are served separately by Vercel."""
import os

from fastapi import FastAPI
from fastapi.responses import JSONResponse
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError


def configured():
    try:
        url = make_url(os.getenv("DATABASE_URL", ""))
    except (ArgumentError, ValueError):
        return False
    return url.drivername in {"postgres", "postgresql", "postgresql+psycopg"}


if configured():
    os.environ["SECURE_COOKIE"] = "true"
    os.environ["LOCAL_MAILBOX"] = "0"
    if os.getenv("VERCEL_PROJECT_PRODUCTION_URL"):
        os.environ.setdefault(
            "ORIGIN", "https://" + os.environ["VERCEL_PROJECT_PRODUCTION_URL"]
        )
    from app.main import app
else:
    # Fail closed without importing the local SQLite fallback or logging credentials.
    app = FastAPI(openapi_url=None)

    @app.api_route("/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"])
    def unavailable():
        return JSONResponse(
            {"detail": "PostgreSQL DATABASE_URL is missing or invalid. Configure it in Vercel and redeploy."},
            status_code=503,
            headers={"Cache-Control": "no-store"},
        )
