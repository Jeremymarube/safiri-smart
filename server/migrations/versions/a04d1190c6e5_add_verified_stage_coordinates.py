"""Track stage coordinate type and verification.

Revision ID: a04d1190c6e5
Revises: 8ac9812f4d10
Create Date: 2026-12-22 12:50:00.000000
"""
from alembic import op
import sqlalchemy as sa


revision = "a04d1190c6e5"
down_revision = "8ac9812f4d10"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("stages") as batch_op:
        batch_op.add_column(sa.Column("stop_type", sa.String(length=20), nullable=True))
        batch_op.add_column(
            sa.Column(
                "coordinates_verified",
                sa.Boolean(),
                nullable=False,
                server_default=sa.false(),
            ),
        )
        batch_op.add_column(sa.Column("coordinate_source", sa.String(length=300), nullable=True))
        batch_op.add_column(
            sa.Column("coordinates_verified_at", sa.DateTime(timezone=True), nullable=True),
        )
        batch_op.add_column(sa.Column("coordinates_verified_by_id", sa.Integer(), nullable=True))
        batch_op.create_check_constraint(
            "ck_stages_stop_type",
            "stop_type IS NULL OR stop_type IN ('matatu_stage', 'bus_stop')",
        )
        batch_op.create_check_constraint(
            "ck_stages_verified_coordinates",
            "coordinates_verified = false OR (latitude IS NOT NULL AND longitude IS NOT NULL "
            "AND stop_type IS NOT NULL AND coordinate_source IS NOT NULL "
            "AND coordinates_verified_at IS NOT NULL)",
        )
        batch_op.create_foreign_key(
            "fk_stages_coordinates_verified_by_users",
            "users",
            ["coordinates_verified_by_id"],
            ["id"],
            ondelete="SET NULL",
        )


def downgrade():
    with op.batch_alter_table("stages") as batch_op:
        batch_op.drop_constraint("fk_stages_coordinates_verified_by_users", type_="foreignkey")
        batch_op.drop_constraint("ck_stages_verified_coordinates", type_="check")
        batch_op.drop_constraint("ck_stages_stop_type", type_="check")
        batch_op.drop_column("coordinates_verified_by_id")
        batch_op.drop_column("coordinates_verified_at")
        batch_op.drop_column("coordinate_source")
        batch_op.drop_column("coordinates_verified")
        batch_op.drop_column("stop_type")
