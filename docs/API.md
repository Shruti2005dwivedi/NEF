# API

FastAPI serves the interactive API reference at `/docs` and publishes the schema at `/openapi.json`. Sign in with JSON `email` and `password`, then pass the access token as `Authorization: Bearer <access_token>`. The frontend generates TypeScript types from the schema.

| Method and path | Use |
| --- | --- |
| GET /health | Check selected providers |
| POST /auth/login | Exchange credentials for an eight-hour teacher session |
| GET /me | Fetch the authenticated teacher and assigned centre |
| GET /centres | List centres for onboarding and card lookup |
| GET, POST /children | List children at the teacher’s centre or create a child |
| GET, PATCH, DELETE /children/{id} | Read, edit or erase a child |
| POST /children/{id}/consent | Grant or withdraw guardian consent |
| GET /children/{id}/timeline | Read handovers, gains in independent skills, and follow-ups |
| GET /children/{id}/export | Export the child’s record and typed notes as JSON |
| POST /children/{id}/followups | Save an authenticated typed follow-up |
| GET /children/{id}/followups/{followup_id}/audio | Stream consented centre follow-up audio |
| GET, POST /handovers | List handovers or create a draft using multipart form fields |
| GET /handovers/{id} | Read handover state, observations, preview and processing trace |
| GET /handovers/{id}/audio | Stream the recorded note for teacher review |
| POST /handovers/{id}/process | Process a draft and persist observations and the trace |
| PATCH /handovers/{id}/observations | Save the reviewed list of skill IDs and statuses |
| POST /handovers/{id}/validate | Recompute translation flags for the selected language pair |
| POST /handovers/{id}/approve | Confirm the card and create its version record |
| POST /handovers/{id}/rerecord | Replace the note and reset observations |
| GET /cards/{id}/pdf | Download the approved A5 PDF. Create a share link first for an active QR. |
| GET, POST /cards/{id}/share | Fetch the current share code or issue a signed link, code and QR |
| POST /cards/{id}/revoke | Disable the active link and code |
| GET /public/card/{credential} | Read an approved card with a valid signed token or six-character code |
| POST /public/card/{credential}/acknowledge | Record that a receiver used the card |
| POST /public/card/{credential}/followups | Add a typed reply while sharing is active |
| POST /public/card/{credential}/followups/audio | Upload a short reply as multipart `audio` |
| POST /public/card/{credential}/receive | Transfer centre membership. Requires a receiving teacher session and `X-Child-Code`. |
| GET /lookup?pseudonym=&centre= | Recover an active short code with the child code and sending centre |
| GET /skills?q= | Search the skill catalogue |
| GET /admin/stats | Read aggregate indicators for the authorised teacher’s centre |
| GET /admin/eval | Read the generated synthetic analysis |
| GET /admin/synthetic-baseline/{sample} | Read the comparison for a bundled synthetic note |

A new handover requires `child_id` and one of `text`, `sample` or `audio`. Audio uploads are limited to 5 MB and checked against the declared MIME type. Include a consistent `submission_key` across retries. The API scopes it to the signed-in teacher. Browsers may include `recording_started_at` as an ISO timestamp for time-to-approve metrics.

Public card responses include fixed labels and a short footer. They omit audio, transcript and evidence. A card view is logged whenever a public fetch succeeds. The app handles expiry and revocation on each public request.
