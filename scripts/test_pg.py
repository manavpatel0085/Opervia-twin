import os, subprocess, sys
from pathlib import Path

os.environ["XDG_RUNTIME_DIR"] = str(Path(".data").resolve())
Path(".data").mkdir(mode=0o700, exist_ok=True)
import pgserver

s = pgserver.get_server(".data/testdb")
url = s.get_uri().replace("postgresql:", "postgresql+psycopg:")
from sqlalchemy import create_engine

with create_engine(url, isolation_level="AUTOCOMMIT").connect() as conn:
    if not conn.exec_driver_sql(
        "SELECT 1 FROM pg_database WHERE datname='opervia_test'"
    ).first():
        conn.exec_driver_sql("CREATE DATABASE opervia_test")
os.environ["TEST_DATABASE_URL"] = os.environ["DATABASE_URL"] = url.replace(
    "/postgres?", "/opervia_test?"
)
subprocess.run(["alembic", "upgrade", "head"], check=True)
sys.exit(subprocess.call(["pytest", "-q", "tests", "-x"]))
