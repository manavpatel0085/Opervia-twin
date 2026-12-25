from alembic import op
import sqlalchemy as sa

revision = "002"
down_revision = "001"


def upgrade():
    if "style" not in {
        c["name"] for c in sa.inspect(op.get_bind()).get_columns("nodes")
    }:
        op.add_column(
            "nodes", sa.Column("style", sa.JSON, nullable=False, server_default="{}")
        )


def downgrade():
    op.drop_column("nodes", "style")
