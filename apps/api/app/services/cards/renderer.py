from app.services.probes import suggest_probes
from app.services.taxonomy import TAXONOMY
from app.services.validators.backtranslate import STATUS_LABELS


def render_card(child, centre, handover, observations, languages):
    statuses = {row.skill_id: row.status for row in observations}
    return {
        "first_name": child.first_name,
        "from_centre": centre.name,
        "date": handover.approved_at.isoformat() if handover.approved_at else None,
        "languages": languages,
        "groups": [
            {
                "status": status,
                "label": {language: titles[language] for language in languages},
                "skills": [
                    {
                        "skill_id": skill_id,
                        "label": {
                            language: TAXONOMY[skill_id]["labels"][language]
                            for language in languages
                        },
                    }
                    for skill_id, recorded in statuses.items()
                    if recorded == status
                ],
            }
            for status, titles in STATUS_LABELS.items()
        ],
        "probes": [
            {
                "skill_id": skill_id,
                "activity": {
                    language: TAXONOMY[skill_id]["probe_activity"][language]
                    for language in languages
                },
            }
            for skill_id in suggest_probes(statuses)
        ],
        "footer": {
            "en": "Observed by the previous teacher; not an assessment or grade.",
            "hi": "पिछले शिक्षक की टिप्पणियाँ। यह परीक्षा या अंक नहीं हैं।",
            "mr": "मागील शिक्षकांची निरीक्षणे. ही परीक्षा किंवा गुणपत्रिका नाही.",
        },
    }
