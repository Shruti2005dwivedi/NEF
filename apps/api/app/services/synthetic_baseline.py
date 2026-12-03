import re

from app.services.taxonomy import TAXONOMY
from app.services.validators.lexicon import cue_status, negated


def summarize_synthetic(transcript: str) -> dict:
    """Model the shortcuts of an unconstrained summary on a synthetic fixture."""
    claims = {}
    for clause in re.split(r"[.!?।\n]", transcript):
        lower = clause.casefold()
        status = "cannot" if negated(clause) else cue_status(clause)
        if status == "not_assessed":
            status = "independent"
        for skill_id, skill in TAXONOMY.items():
            if any(
                keyword.casefold() in lower
                for group in skill["keywords"].values()
                for keyword in group
            ):
                claims[skill_id] = status
    labels = {
        "independent": "अपने आप कर लेते हैं",
        "with_help": "मदद से कर लेते हैं",
        "cannot": "नहीं कर पाते",
    }
    summary = "। ".join(
        f"{TAXONOMY[skill_id]['labels']['hi']} — {labels[status]}"
        for skill_id, status in claims.items()
    )
    return {
        "summary": summary or "किसी कौशल का उल्लेख नहीं है।",
        "observations": [
            {"skill_id": skill_id, "status": status} for skill_id, status in claims.items()
        ],
    }
