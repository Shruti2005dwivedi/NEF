from app.services.taxonomy import TAXONOMY


def suggest_probes(statuses: dict[str, str]) -> list[str]:
    def order(skill_id: str):
        return TAXONOMY[skill_id]["level"], skill_id

    independent = {skill_id for skill_id, status in statuses.items() if status == "independent"}
    supported = [skill_id for skill_id, status in statuses.items() if status == "with_help"]
    pending = [
        skill_id
        for skill_id, status in statuses.items()
        if status == "not_assessed" and set(TAXONOMY[skill_id]["prerequisites"]) <= independent
    ]
    return (sorted(supported, key=order) + sorted(pending, key=order))[:2]
