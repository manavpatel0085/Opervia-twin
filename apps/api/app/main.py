from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, FileResponse
from fastapi.exceptions import RequestValidationError
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from collections import defaultdict, deque
from pathlib import Path
import time, logging, json
from . import auth, cloud, data, devops, ops, insights

app = FastAPI(
    title="Opervia Twin",
    version="1.0",
    docs_url="/api/docs",
    swagger_ui_oauth2_redirect_url="/api/docs/oauth2-redirect",
    openapi_url="/api/openapi.json",
)
prefix = "/api/v1"
app.include_router(auth.router, prefix=prefix)
hits = defaultdict(deque)
log = logging.getLogger("uvicorn.error")


@app.middleware("http")
async def guard(request: Request, next_call):
    if request.url.path.startswith("/api/"):
        if request.method not in ("GET", "HEAD"):
            if (
                request.headers.get("x-opervia") != "1"
                or request.headers.get("sec-fetch-site") == "cross-site"
            ):
                return JSONResponse({"detail": "Request blocked"}, 403)
            if (
                not request.headers.get("content-length", "0").isdigit()
                or int(request.headers.get("content-length", "0")) > 500000
                or len(await request.body()) > 500000
            ):
                return JSONResponse({"detail": "Body too large"}, 413)
        sensitive = request.method == "POST" and "/auth/" in request.url.path
        queue = hits[(request.client.host if request.client else "local", sensitive)]
        stamp = time.monotonic()
        while queue and stamp - queue[0] > 60:
            queue.popleft()
        if len(queue) >= (25 if sensitive else 600):
            return JSONResponse(
                {"detail": "Too many requests. Retry in a minute."}, 429
            )
        queue.append(stamp)
    response = await next_call(request)
    if request.url.path.startswith("/api/v1"):
        log.info(
            json.dumps(
                {
                    "method": request.method,
                    "route": getattr(request.scope.get("route"), "path", "unknown"),
                    "status": response.status_code,
                }
            )
        )
    response.headers.update(
        {
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
            "Cache-Control": "no-store",
            "Permissions-Policy": "camera=(), microphone=()",
        }
    )
    return response


@app.exception_handler(RequestValidationError)
async def invalid(_, err):
    e = err.errors()[0]
    return JSONResponse({"detail": str(e["loc"][-1]) + " · " + e["msg"]}, 422)


@app.exception_handler(IntegrityError)
async def conflict(*args):
    return JSONResponse({"detail": "Duplicate or conflicting record"}, 409)


@app.get("/api", include_in_schema=False)
@app.get("/api/", include_in_schema=False)
@app.get("/api/v1", include_in_schema=False)
@app.get("/api/v1/", include_in_schema=False)
def api_index():
    return {
        "service": "Opervia Twin API",
        "documentation": "/api/docs",
        "health": "/api/v1/health",
        "account_readiness": "/api/v1/ready",
    }


@app.get("/fastapi", include_in_schema=False)
@app.get("/fastapi/", include_in_schema=False)
@app.get(prefix + "/health")
def health():
    try:
        with auth.engine.connect() as conn:
            owner = conn.execute(
                auth.roles.select().where(auth.roles.c.id == "Owner")
            ).first()
            conn.execute(auth.sessions.select().limit(0))
            conn.execute(auth.resources.select().limit(0))
    except SQLAlchemyError:
        log.error("Workspace database health check failed")
        return JSONResponse({"status": "unavailable"}, status_code=503)
    if owner is None:
        return JSONResponse({"status": "uninitialized"}, status_code=503)
    if getattr(app.state, "temporary_demo", False):
        return {"status": "demo-only", "storage": "temporary", "accounts": False}
    return {"status": "ready"}


@app.get(prefix + "/ready")
def account_readiness():
    result = health()
    if isinstance(result, dict) and result["status"] == "demo-only":
        return JSONResponse(result, status_code=503)
    return result


app.include_router(data.router, prefix=prefix)
app.include_router(cloud.router, prefix=prefix)
app.include_router(devops.router, prefix=prefix)
app.include_router(ops.router, prefix=prefix)
app.include_router(insights.router, prefix=prefix)
# ROUTERS
static = Path(__file__).resolve().parents[2] / "web" / "dist"


@app.get("/{path:path}", include_in_schema=False)
def frontend(path: str):
    if path == "api" or path.startswith("api/") or not (static / "index.html").is_file():
        return JSONResponse({"detail": "Not found"}, 404)
    f = (static / path).resolve()
    return FileResponse(
        f if f.is_relative_to(static) and f.is_file() else static / "index.html"
    )
