# API

FastAPI serves the interactive API reference at `/docs` and the schema at `/openapi.json`. Authenticated routes accept an `Authorization: Bearer <access_token>` header.

| Method and path | Use |
| --- | --- |
| GET /health | Check the selected providers |
| POST /auth/login | Exchange email and password for an eight-hour teacher session |
| GET /me | Fetch the signed-in teacher and centre |
| GET /centres | List centre names for onboarding and card lookup |
| GET, POST /children | List children at the teacher’s centre or create a child |
| GET, PATCH, DELETE /children/{id} | Read, edit or erase a child |
| POST /children/{id}/consent | Grant or withdraw guardian consent |
| GET /children/{id}/timeline | Read handovers and follow-ups in date order |
| GET /children/{id}/export | Export the child’s record as JSON |
| POST /children/{id}/followups | Save a typed follow-up |
| GET, POST /handovers | List handovers or create a draft using multipart form fields |
| GET /handovers/{id} | Read current state, observations, preview and processing trace |
| GET /handovers/{id}/audio | Stream the authorised teacher’s audio |
| POST /handovers/{id}/process | Process a draft and persist its observations and trace |
| PATCH /handovers/{id}/observations | Replace the reviewed list of skill IDs and statuses |
| POST /handovers/{id}/approve | Confirm a distinct pair of languages and create the card |
| POST /handovers/{id}/rerecord | Replace the note and reset its observations |
| GET /cards/{id}/pdf | Download the approved A5 PDF |
| POST /cards/{id}/share | Issue a signed link, six-character code and base64 PNG QR |
| POST /cards/{id}/revoke | Invalidate the active link and code |
| GET /public/card/{credential} | Read the approved card with a signed link or six-character code |
| POST /public/card/{credential}/acknowledge | Record that the receiver used the card |
| POST /public/card/{credential}/followups | Save a typed reply while the share is active |
| GET /lookup?pseudonym=&centre= | Recover the active short code using the child code and sending centre |
| GET /skills?q= | Search the fixed catalogue |

A new handover requires `child_id` and exactly one of `text`, `sample` or `audio`. Supply a stable `submission_key` when retrying an offline submission. Audio is limited to 5 MB. The key is scoped to the authenticated teacher. Public card responses omit the transcript, evidence and guardian information.
