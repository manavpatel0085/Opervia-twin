from alembic import context
from app.db import engine, meta, app_schema

with engine.begin() as c:
    if app_schema:
        c.exec_driver_sql("CREATE SCHEMA IF NOT EXISTS opervia_private")
        c.exec_driver_sql("REVOKE ALL ON SCHEMA opervia_private FROM PUBLIC")
        c.exec_driver_sql("SET LOCAL search_path TO opervia_private")
    context.configure(connection=c, target_metadata=meta, version_table_schema=app_schema)
    with context.begin_transaction():
        context.run_migrations()
