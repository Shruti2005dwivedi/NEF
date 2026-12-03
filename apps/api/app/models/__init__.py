from datetime import UTC, datetime

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import DeclarativeBase, mapped_column


class Base(DeclarativeBase):
    pass


def utc_now() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


class Centre(Base):
    __tablename__ = "centres"

    id = mapped_column(Integer, primary_key=True)
    name = mapped_column(String(100), nullable=False)
    area = mapped_column(String(100), nullable=False)
    city = mapped_column(String(100), nullable=False)


class Teacher(Base):
    __tablename__ = "teachers"

    id = mapped_column(Integer, primary_key=True)
    name = mapped_column(String(100), nullable=False)
    email = mapped_column(String(254), unique=True, nullable=False)
    phone = mapped_column(String(24), nullable=True)
    centre_id = mapped_column(Integer, ForeignKey("centres.id"), nullable=False)
    language_pref = mapped_column(String(2), default="en", nullable=False)
    password_hash = mapped_column(String(255), nullable=False)


class Child(Base):
    __tablename__ = "children"

    id = mapped_column(Integer, primary_key=True)
    pseudonym_code = mapped_column(String(16), unique=True, nullable=False)
    first_name = mapped_column(String(80), nullable=False)
    age_band = mapped_column(String(12), nullable=False)
    home_language = mapped_column(String(20), nullable=False)
    centre_id = mapped_column(Integer, ForeignKey("centres.id"), nullable=False)
    consent_status = mapped_column(String(20), default="pending", nullable=False)
    consent_at = mapped_column(DateTime, nullable=True)
    guardian_contact_optional = mapped_column(String(120), nullable=True)


class Handover(Base):
    __tablename__ = "handovers"

    id = mapped_column(Integer, primary_key=True)
    child_id = mapped_column(
        Integer, ForeignKey("children.id", ondelete="CASCADE"), index=True, nullable=False
    )
    from_teacher_id = mapped_column(Integer, ForeignKey("teachers.id"), nullable=False)
    from_centre_id = mapped_column(Integer, ForeignKey("centres.id"), nullable=False)
    to_centre_id = mapped_column(Integer, ForeignKey("centres.id"), nullable=True)
    audio_path = mapped_column(String(300), nullable=True)
    audio_filename = mapped_column(String(255), nullable=True)
    transcript = mapped_column(Text, nullable=True)
    asr_provider = mapped_column(String(24), nullable=True)
    llm_provider = mapped_column(String(24), nullable=True)
    language_detected = mapped_column(String(24), nullable=True)
    language_hint = mapped_column(String(24), nullable=True)
    status = mapped_column(String(20), default="draft", nullable=False)
    trace = mapped_column(JSON, default=list, nullable=False)
    teacher_edited = mapped_column(Boolean, default=False, nullable=False)
    needs_rerecord = mapped_column(Boolean, default=False, nullable=False)
    submission_key = mapped_column(String(64), unique=True, nullable=True)
    recording_started_at = mapped_column(DateTime, nullable=True)
    created_at = mapped_column(DateTime, default=utc_now, nullable=False)
    approved_at = mapped_column(DateTime, nullable=True)


class Observation(Base):
    __tablename__ = "observations"

    id = mapped_column(Integer, primary_key=True)
    handover_id = mapped_column(
        Integer, ForeignKey("handovers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    skill_id = mapped_column(String(48), ForeignKey("skills.id"), nullable=False)
    status = mapped_column(String(20), nullable=False)
    evidence_quote = mapped_column(Text, default=str, nullable=False)
    start_ms = mapped_column(Integer, nullable=True)
    end_ms = mapped_column(Integer, nullable=True)
    confidence = mapped_column(Float, nullable=True)
    source = mapped_column(String(8), default="ai", nullable=False)
    validator_notes = mapped_column(JSON, default=list, nullable=False)


class Card(Base):
    __tablename__ = "cards"

    id = mapped_column(Integer, primary_key=True)
    handover_id = mapped_column(
        Integer, ForeignKey("handovers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    version = mapped_column(Integer, default=1, nullable=False)
    lang_pair = mapped_column(JSON, nullable=False)
    pdf_path = mapped_column(String(300), nullable=True)
    share_token = mapped_column(String(64), unique=True, nullable=True)
    short_code = mapped_column(String(6), unique=True, nullable=True)
    expires_at = mapped_column(DateTime, nullable=True)
    revoked = mapped_column(Boolean, default=False, nullable=False)


class CardView(Base):
    __tablename__ = "card_views"

    id = mapped_column(Integer, primary_key=True)
    card_id = mapped_column(
        Integer, ForeignKey("cards.id", ondelete="CASCADE"), index=True, nullable=False
    )
    viewer_teacher_id = mapped_column(Integer, ForeignKey("teachers.id"), nullable=True)
    viewed_at = mapped_column(DateTime, default=utc_now, nullable=False)
    acknowledged = mapped_column(Boolean, default=False, nullable=False)


class FollowUp(Base):
    __tablename__ = "follow_ups"

    id = mapped_column(Integer, primary_key=True)
    child_id = mapped_column(
        Integer, ForeignKey("children.id", ondelete="CASCADE"), index=True, nullable=False
    )
    teacher_id = mapped_column(Integer, ForeignKey("teachers.id"), nullable=True)
    audio_path = mapped_column(String(300), nullable=True)
    text = mapped_column(Text, nullable=True)
    observations = mapped_column(JSON, default=list, nullable=False)
    created_at = mapped_column(DateTime, default=utc_now, nullable=False)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = mapped_column(Integer, primary_key=True)
    actor = mapped_column(Integer, ForeignKey("teachers.id"), nullable=True)
    action = mapped_column(String(40), nullable=False)
    entity = mapped_column(String(60), nullable=False)
    at = mapped_column(DateTime, default=utc_now, nullable=False)


class Skill(Base):
    __tablename__ = "skills"

    id = mapped_column(String(48), primary_key=True)
    subject = mapped_column(String(30), nullable=False)
    level = mapped_column(Integer, nullable=False)
    prerequisites = mapped_column(JSON, nullable=False)
    labels = mapped_column(JSON, nullable=False)
    probe_activity = mapped_column(JSON, nullable=False)
    keywords = mapped_column(JSON, nullable=False)
    reviewed = mapped_column(Boolean, default=False, nullable=False)
