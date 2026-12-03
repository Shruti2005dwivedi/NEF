# Synthetic handover evaluation

Computed from 30 synthetic teacher notes with hand-labelled skill IDs and statuses.
The baseline is a deterministic proxy for a naive Hindi summary. It uses substring matches,
fills in missing cues and treats untried skills as inability. It is not a measured live LLM.
The mock back-translation checks fixed status label mappings.

| Metric | Baseline | Shiksha Setu |
| --- | ---: | ---: |
| Skills Preserved | 33 | 33 |
| Skills Omitted | 0 | 0 |
| Skills Invented | 4 | 0 |
| Status Flips | 11 | 0 |
| Unassessed Harmful Flips | 11 | 0 |
| Schema Valid Cases | 0 | 30 |
| Grounded Observations | 0 | 33 |
| Backtranslation Mismatches | 0 | 0 |
| Schema Validity Rate | 0.0% | 100.0% |
| Evidence Grounding Rate | 0.0% | 100.0% |
| Backtranslation Mismatch Rate | N/A | 0.0% |

## Cases

| Case | Language | Baseline flips | Pipeline flips |
| --- | --- | ---: | ---: |
| en-01 | en | 1 | 0 |
| en-02 | en | 0 | 0 |
| en-03 | en | 0 | 0 |
| en-04 | en | 1 | 0 |
| en-05 | en | 0 | 0 |
| hi-01 | hi | 0 | 0 |
| hi-02 | hi | 0 | 0 |
| hi-03 | hi | 1 | 0 |
| hi-04 | hi | 1 | 0 |
| hi-05 | hi | 0 | 0 |
| hi-06 | hi | 0 | 0 |
| hi-07 | hi | 0 | 0 |
| hi-08 | hi | 0 | 0 |
| hi-09 | hi | 1 | 0 |
| hi-10 | hi | 0 | 0 |
| mixed-01 | mixed | 1 | 0 |
| mixed-02 | mixed | 0 | 0 |
| mixed-03 | mixed | 1 | 0 |
| mixed-04 | mixed | 1 | 0 |
| mixed-05 | mixed | 0 | 0 |
| mr-01 | mr | 0 | 0 |
| mr-02 | mr | 0 | 0 |
| mr-03 | mr | 1 | 0 |
| mr-04 | mr | 1 | 0 |
| mr-05 | mr | 0 | 0 |
| mr-06 | mr | 0 | 0 |
| mr-07 | mr | 0 | 0 |
| mr-08 | mr | 0 | 0 |
| mr-09 | mr | 1 | 0 |
| mr-10 | mr | 0 | 0 |
