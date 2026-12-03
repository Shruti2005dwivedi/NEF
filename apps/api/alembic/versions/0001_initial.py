"""Create the initial handover schema."""

import sqlalchemy as sa

from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "skills",
        sa.Column("id", sa.String(48), primary_key=True),
        sa.Column("subject", sa.String(30), nullable=False),
        sa.Column("level", sa.Integer, nullable=False),
        sa.Column("prerequisites", sa.JSON, nullable=False),
        sa.Column("labels", sa.JSON, nullable=False),
        sa.Column("probe_activity", sa.JSON, nullable=False),
        sa.Column("keywords", sa.JSON, nullable=False),
        sa.Column("reviewed", sa.Boolean, nullable=False),
    )
    op.create_table(
        "centres",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("area", sa.String(100), nullable=False),
        sa.Column("city", sa.String(100), nullable=False),
    )
    op.create_table(
        "teachers",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("email", sa.String(254), nullable=False, unique=True),
        sa.Column("phone", sa.String(24), nullable=True),
        sa.Column("centre_id", sa.Integer, sa.ForeignKey("centres.id"), nullable=False),
        sa.Column("language_pref", sa.String(2), nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=False),
    )
    op.create_table(
        "children",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("pseudonym_code", sa.String(16), nullable=False, unique=True),
        sa.Column("first_name", sa.String(80), nullable=False),
        sa.Column("age_band", sa.String(12), nullable=False),
        sa.Column("home_language", sa.String(20), nullable=False),
        sa.Column("centre_id", sa.Integer, sa.ForeignKey("centres.id"), nullable=False),
        sa.Column("consent_status", sa.String(20), nullable=False),
        sa.Column("consent_at", sa.DateTime, nullable=True),
        sa.Column("guardian_contact_optional", sa.String(120), nullable=True),
    )
    op.create_table(
        "handovers",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column(
            "child_id", sa.Integer, sa.ForeignKey("children.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("from_teacher_id", sa.Integer, sa.ForeignKey("teachers.id"), nullable=False),
        sa.Column("from_centre_id", sa.Integer, sa.ForeignKey("centres.id"), nullable=False),
        sa.Column("to_centre_id", sa.Integer, sa.ForeignKey("centres.id"), nullable=True),
        sa.Column("audio_path", sa.String(300), nullable=True),
        sa.Column("audio_filename", sa.String(255), nullable=True),
        sa.Column("transcript", sa.Text, nullable=True),
        sa.Column("asr_provider", sa.String(24), nullable=True),
        sa.Column("llm_provider", sa.String(24), nullable=True),
        sa.Column("language_detected", sa.String(24), nullable=True),
        sa.Column("language_hint", sa.String(24), nullable=True),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("trace", sa.JSON, nullable=False),
        sa.Column("teacher_edited", sa.Boolean, nullable=False),
        sa.Column("needs_rerecord", sa.Boolean, nullable=False),
        sa.Column("submission_key", sa.String(64), nullable=True, unique=True),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("approved_at", sa.DateTime, nullable=True),
    )
    op.create_index("ix_handovers_child_id", "handovers", ["child_id"])
    op.create_table(
        "observations",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column(
            "handover_id",
            sa.Integer,
            sa.ForeignKey("handovers.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("skill_id", sa.String(48), sa.ForeignKey("skills.id"), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("evidence_quote", sa.Text, nullable=False),
        sa.Column("start_ms", sa.Integer, nullable=True),
        sa.Column("end_ms", sa.Integer, nullable=True),
        sa.Column("confidence", sa.Float, nullable=True),
        sa.Column("source", sa.String(8), nullable=False),
        sa.Column("validator_notes", sa.JSON, nullable=False),
    )
    op.create_index("ix_observations_handover_id", "observations", ["handover_id"])
    op.create_table(
        "cards",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column(
            "handover_id",
            sa.Integer,
            sa.ForeignKey("handovers.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("version", sa.Integer, nullable=False),
        sa.Column("lang_pair", sa.JSON, nullable=False),
        sa.Column("pdf_path", sa.String(300), nullable=True),
        sa.Column("share_token", sa.String(64), nullable=True, unique=True),
        sa.Column("short_code", sa.String(6), nullable=True, unique=True),
        sa.Column("expires_at", sa.DateTime, nullable=True),
        sa.Column("revoked", sa.Boolean, nullable=False),
    )
    op.create_index("ix_cards_handover_id", "cards", ["handover_id"])
    op.create_table(
        "card_views",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column(
            "card_id", sa.Integer, sa.ForeignKey("cards.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("viewer_teacher_id", sa.Integer, sa.ForeignKey("teachers.id"), nullable=True),
        sa.Column("viewed_at", sa.DateTime, nullable=False),
        sa.Column("acknowledged", sa.Boolean, nullable=False),
    )
    op.create_index("ix_card_views_card_id", "card_views", ["card_id"])
    op.create_table(
        "follow_ups",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column(
            "child_id", sa.Integer, sa.ForeignKey("children.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("teacher_id", sa.Integer, sa.ForeignKey("teachers.id"), nullable=True),
        sa.Column("audio_path", sa.String(300), nullable=True),
        sa.Column("text", sa.Text, nullable=True),
        sa.Column("observations", sa.JSON, nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False),
    )
    op.create_index("ix_follow_ups_child_id", "follow_ups", ["child_id"])
    op.create_table(
        "audit_logs",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("actor", sa.Integer, sa.ForeignKey("teachers.id"), nullable=True),
        sa.Column("action", sa.String(40), nullable=False),
        sa.Column("entity", sa.String(60), nullable=False),
        sa.Column("at", sa.DateTime, nullable=False),
    )


def downgrade():
    op.drop_table("audit_logs")
    op.drop_table("follow_ups")
    op.drop_table("card_views")
    op.drop_table("cards")
    op.drop_table("observations")
    op.drop_table("handovers")
    op.drop_table("children")
    op.drop_table("teachers")
    op.drop_table("centres")
    op.drop_table("skills")
