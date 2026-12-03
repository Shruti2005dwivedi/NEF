import json

from app.config import DATA_DIR


def load_data(name: str):
    return json.loads((DATA_DIR / name).read_text(encoding="utf-8"))


TAXONOMY = {entry["id"]: entry for entry in load_data("taxonomy.json")}
LEXICON = load_data("lexicon.json")
BANNED_TERMS = load_data("banned_terms.json")
