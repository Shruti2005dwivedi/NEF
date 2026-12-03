"""Track the start of a teacher note for approval timing."""

import sqlalchemy as sa

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("handovers", sa.Column("recording_started_at", sa.DateTime(), nullable=True))


def downgrade():
    op.drop_column("handovers", "recording_started_at")
