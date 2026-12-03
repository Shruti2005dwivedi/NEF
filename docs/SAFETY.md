# Safety

Card copy comes from a fixed taxonomy with three statuses. The extractor returns skill IDs, structured statuses, confidence and evidence quotes. The teacher reviews the source before publication. `not_assessed` means that a skill was untried or evidence was inadequate. It carries no grade or diagnosis.

| Risk | Control | Remaining limit |
| --- | --- | --- |
| Fabricated or irrelevant claims | Strict output schema, taxonomy lookup, one retry, transcript matching, and teacher approval. Fuzzy matches are replaced by the actual transcript span. | A matching quote can be semantically irrelevant. Teachers must check context. |
| Status flipped by negation | Positive cues are required and untried or negated language takes precedence. The evaluation includes Hindi, Marathi, English and Roman-script mixed notes. | Lexicons can miss dialects, unusual syntax, quoted speech and complicated corrections. |
| ASR errors | Preserve provider metadata and timestamps, flag low confidence, support replay and allow re-recording or typed replacement. | Provider confidence is heuristic or missing. The teacher should compare the transcript with the audio. |
| Translation changes meaning | Use fixed localized labels, check statuses with the selected back-translator, and block approval on mismatches. | The mock checks label mappings only. Native speakers must review semantic accuracy. |
| Privacy and lost links | Consent gate, centre-scoped teacher operations, bearer token expiry, short-code rate limit, revocation and deletion. | Printed copies remain with recipients. Anyone with an active credential can open the card. |
| Grading or stigmatizing labels | No placement label or ability grade is generated. Fixed wording, a banned-term filter and contextual probe activities support a specific first lesson. | Teachers and centres need guidance to keep cards out of high-stakes placement decisions. |

## Taxonomy review

The 50 entries cover primary numeracy and early Marathi, Hindi and English literacy. Skill levels order suggested activities and approximate Classes 1–4. Native-speaker primary educators must review the naturalness of labels, status headings, regional cues, and the feasibility of activities, then verify the exact mapping to NCERT and Balbharati lessons before changing any `reviewed: false` flag. [NCERT elementary learning outcomes](https://www.ncert.nic.in/learning-outcome.php?ln=en) · [Balbharati mathematics workbooks](https://books.ebalbharati.in/ebookmwb.aspx)

## Evaluating the prototype

The synthetic summary comparison deliberately simulates a naive summary. It is shown only for bundled samples and does not take a child’s transcript as input. The generated report records status flips, omissions, inventions, JSON/schema validity, evidence grounding and back-translation mismatches on 30 fixtures. Benchmark dialects and live providers with consented or synthetic speech before using the results to make claims about field accuracy. [Synthetic results](../eval/report.md)
