from app.services.extract.base import Status
from app.services.validators.lexicon import cue_status


def require_positive_cue(status: Status, evidence: str) -> Status:
    return status if status == cue_status(evidence) else "not_assessed"
