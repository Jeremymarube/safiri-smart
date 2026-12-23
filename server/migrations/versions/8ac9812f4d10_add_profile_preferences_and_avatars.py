"""Add profile preferences and avatar storage.

Revision ID: 8ac9812f4d10
Revises: fbb365bae301
Create Date: 2026-12-22 12:27:00.000000
"""
from alembic import op
import sqlalchemy as sa


revision = "8ac9812f4d10"
down_revision = "fbb365bae301"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "users",
        sa.Column(
            "preferences",
            sa.JSON(),
            nullable=False,
            server_default=sa.text("'{}'"),
        ),
    )
    op.add_column("users", sa.Column("avatar_data", sa.LargeBinary(), nullable=True))
    op.add_column("users", sa.Column("avatar_mime_type", sa.String(length=32), nullable=True))
    op.add_column(
        "users",
        sa.Column("avatar_updated_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade():
    op.drop_column("users", "avatar_updated_at")
    op.drop_column("users", "avatar_mime_type")
    op.drop_column("users", "avatar_data")
    op.drop_column("users", "preferences")
