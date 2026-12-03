import json
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT / "apps" / "api"))

from app.services.asr.mock import MockASR  # noqa: E402
from app.services.extract.rule_based import RuleBased  # noqa: E402
from app.services.validators.evidence import evidence_span  # noqa: E402
from app.services.validators.pipeline import process  # noqa: E402
from baseline import summarize_synthetic  # noqa: E402


def compare(expected, observations, transcript, schema_valid, mismatch, rendered):
    submitted = {item["skill_id"]: item["status"] for item in observations}
    shared = expected.keys() & submitted.keys()
    return {
        "skills_preserved": len(shared),
        "skills_omitted": len(expected.keys() - submitted.keys()),
        "skills_invented": len(submitted.keys() - expected.keys()),
        "status_flips": sum(expected[key] != submitted[key] for key in shared),
        "unassessed_harmful_flips": sum(
            expected[key] == "not_assessed" and submitted[key] in {"cannot", "independent"}
            for key in shared
        ),
        "schema_valid_cases": int(schema_valid),
        "grounded_observations": sum(bool(item.get("evidence_quote")) and
                                    evidence_span(transcript, item["evidence_quote"]) is not None
                                    for item in observations),
        "observations": len(observations),
        "backtranslation_mismatches": mismatch,
        "translated_lines": rendered,
    }


def run():
    cases = []
    totals = {"baseline": Counter(), "shiksha_setu": Counter()}
    for path in sorted((HERE / "gold").iterdir()):
        gold = json.loads((path / "labels.json").read_text(encoding="utf-8"))
        assert gold["synthetic"] is True
        transcript = (path / "transcript.txt").read_text(encoding="utf-8").strip()
        expected = {item["skill_id"]: item["status"] for item in gold["observations"]}
        baseline = summarize_synthetic(transcript)
        result = process(MockASR().transcribe(text=transcript, hint=gold["language"]),
                         RuleBased(), ("hi", "mr"))
        observed = [row.model_dump() for row in result.observations]
        flags = result.trace[-1]["flags"]
        metrics = {
            "baseline": compare(expected, baseline["observations"], transcript, False, 0, 0),
            "shiksha_setu": compare(expected, observed, transcript, True, len(flags), len(observed) * 2),
        }
        for system, scores in metrics.items():
            totals[system].update(scores)
        cases.append({
            "id": path.name, "language": gold["language"], "transcript": transcript,
            "expected": gold["observations"], "baseline": baseline, "shiksha_setu": observed,
            "metrics": metrics,
        })
    for result in totals.values():
        result["schema_validity_rate"] = result["schema_valid_cases"] / len(cases)
        result["evidence_grounding_rate"] = (result["grounded_observations"] / result["observations"]
                                             if result["observations"] else None)
        result["backtranslation_mismatch_rate"] = (
            result["backtranslation_mismatches"] / result["translated_lines"]
            if result["translated_lines"] else None
        )
    return {"dataset": "SYNTHETIC", "case_count": len(cases), "metrics": totals, "cases": cases}


def main():
    output = run()
    (HERE / "results.json").write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    lines = ["# Synthetic handover evaluation", "",
             f"Computed from {output['case_count']} synthetic teacher notes with hand-labelled skill IDs and statuses.",
             "The baseline is a deterministic proxy for a naive Hindi summary. It uses substring matches,",
             "fills in missing cues and treats untried skills as inability. It is not a measured live LLM.",
             "The mock back-translation checks fixed status label mappings.", "",
             "| Metric | Baseline | Shiksha Setu |", "| --- | ---: | ---: |"]
    a, b = (output["metrics"][name] for name in ("baseline", "shiksha_setu"))
    for key in a:
        if key in {"observations", "translated_lines"}:
            continue
        values = [a[key], b[key]]
        formatted = ["N/A" if value is None else f"{value:.1%}" if key.endswith("_rate")
                     else str(value) for value in values]
        lines.append(f"| {key.replace('_', ' ').title()} | {formatted[0]} | {formatted[1]} |")
    lines += ["", "## Cases", "", "| Case | Language | Baseline flips | Pipeline flips |",
              "| --- | --- | ---: | ---: |"]
    for case in output["cases"]:
        scores = case["metrics"]
        lines.append(f"| {case['id']} | {case['language']} | {scores['baseline']['status_flips']} | "
                     f"{scores['shiksha_setu']['status_flips']} |")
    (HERE / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Evaluated {output['case_count']} synthetic cases.")


if __name__ == "__main__":
    main()
