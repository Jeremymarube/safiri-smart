"""Add source verification metadata and archived route status.

Revision ID: b72f1a9c34de
Revises: a04d1190c6e5
Create Date: 2026-12-22 14:40:00.000000
"""
from alembic import op
import sqlalchemy as sa


revision = "b72f1a9c34de"
down_revision = "a04d1190c6e5"
branch_labels = None
depends_on = None


def add_source_columns(table_name):
    with op.batch_alter_table(table_name) as batch_op:
        batch_op.add_column(sa.Column("source_reference", sa.String(length=500), nullable=True))
        batch_op.add_column(sa.Column("source_date", sa.Date(), nullable=True))
        batch_op.add_column(sa.Column("source_verified_at", sa.DateTime(timezone=True), nullable=True))
        batch_op.add_column(sa.Column("source_verified_by_id", sa.Integer(), nullable=True))
        batch_op.create_foreign_key(
            f"fk_{table_name}_source_verified_by_users",
            "users",
            ["source_verified_by_id"],
            ["id"],
            ondelete="SET NULL",
        )


def upgrade():
    with op.batch_alter_table("routes") as batch_op:
        batch_op.drop_constraint("ck_routes_status", type_="check")
        batch_op.create_check_constraint(
            "ck_routes_status",
            "status IN ('pending', 'approved', 'rejected', 'archived')",
        )
    add_source_columns("routes")
    add_source_columns("stages")
    add_source_columns("fares")
    op.execute(
        "UPDATE routes SET status = 'pending', reviewed_by_id = NULL, reviewed_at = NULL "
        "WHERE status = 'approved'"
    )
    op.execute(
        "UPDATE fares SET status = 'pending', reviewed_by_id = NULL, reviewed_at = NULL "
        "WHERE status = 'approved'"
    )


def downgrade():
    op.execute("UPDATE routes SET status = 'rejected' WHERE status = 'archived'")
    for table_name in ("fares", "stages", "routes"):
        with op.batch_alter_table(table_name) as batch_op:
            batch_op.drop_constraint(
                f"fk_{table_name}_source_verified_by_users",
                type_="foreignkey",
            )
            batch_op.drop_column("source_verified_by_id")
            batch_op.drop_column("source_verified_at")
            batch_op.drop_column("source_date")
            batch_op.drop_column("source_reference")
    with op.batch_alter_table("routes") as batch_op:
        batch_op.drop_constraint("ck_routes_status", type_="check")
        batch_op.create_check_constraint(
            "ck_routes_status",
            "status IN ('pending', 'approved', 'rejected')",
        )
