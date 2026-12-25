FROM node:24-bookworm-slim AS web
WORKDIR /build
COPY apps/web/package*.json ./
RUN npm ci
COPY apps/web/ ./
RUN npm run build
FROM python:3.12-slim
WORKDIR /srv
ENV PYTHONPATH=/srv/apps/api PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY apps/api/requirements.txt .
RUN pip install --no-cache-dir --no-compile -r requirements.txt && useradd --system --uid 10001 opervia
COPY --chmod=0555 apps/api/app apps/api/app
COPY --chmod=0555 database database
COPY --chmod=0555 alembic.ini .
COPY --from=web --chmod=0555 /build/dist apps/web/dist
USER opervia
EXPOSE 8100
CMD ["uvicorn","app.main:app","--host","0.0.0.0","--port","8100"]
