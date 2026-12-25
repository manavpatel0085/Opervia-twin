from alembic import op
from sqlalchemy.orm import Session
from app.db import meta, seed_roles

revision = "001"
down_revision = None


def upgrade():
    meta.create_all(op.get_bind())
    with Session(op.get_bind()) as db:
        seed_roles(db)
        db.commit()


def downgrade():
    meta.drop_all(op.get_bind())
