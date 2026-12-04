# Shiksha Setu

Shiksha Setu turns a short teacher note into a bilingual learning handover card for a child whose family is moving. The receiving teacher scans the card, sees what was observed, and gets an activity to try on the first morning.

## Run the keyless demo

Requires Docker Compose and Make. From a terminal:

```sh
git clone https://github.com/Shruti2005dwivedi/NEF.git
cd NEF
make demo
```

Open **http://localhost:3000** and select **Try demo**. Choose **New handover**, select a demo child, then choose a Marathi, Hindi, or mixed sample. Review and approve the card, create a share link, and open the **Start here** view. See the [three-minute demo](docs/DEMO_SCRIPT.md).

On Windows without Make, run `docker compose -f docker-compose.yml -f docker-compose.demo.yml up --build`. Without Docker, install Python 3.11 or 3.12 and Node.js 22, then run `python scripts/demo.py` from the repo root. The local launcher installs project dependencies and starts both services.

| Demo account | Email | Password |
| --- | --- | --- |
| Sending teacher, Udaan Learning Centre | `demo@shikshasetu.test` | `learning-demo` |
| Receiving teacher, Nayi Disha Learning Centre | `receiver@shikshasetu.test` | `learning-demo` |

Demo notes, names, and activity are synthetic. Use a disposable demo database. The default mock ASR understands the built-in samples and typed notes. Use a live ASR provider to transcribe a new recording.

## Host the public demo

Import this repository as a Blueprint in the [Render dashboard](https://dashboard.render.com/blueprints). Select the `main` branch, review the single free web service, then deploy. Render supplies the HTTPS URL. Select **Try demo** there to use the seeded records.

The hosted demo uses synthetic data and a disposable SQLite database. Render's free service can sleep when idle, and local data can reset when the service restarts. Use only sample or invented records in the public demo. [Render free tier](https://render.com/docs/free)

## Screenshots

| Landing | Teacher review | Receiving teacher |
| --- | --- | --- |
| ![Landing page](docs/screenshots/landing.png) | ![Evidence and review](docs/screenshots/review.png) | ![Start here card](docs/screenshots/start-here.png) |

## Configuration

Copy `.env.example` to `.env` to change settings. The Next.js public API URL is set at build time.

| Variable | Default or accepted values |
| --- | --- |
| `ASR` | `mock`, `sarvam`, `groq_whisper` |
| `LLM` | `rule_based`, `groq`, `anthropic` |
| `BACKTRANSLATION` | `mock`, `rule_based`, `groq`, `anthropic` |
| `SARVAM_API_KEY`, `GROQ_API_KEY`, `ANTHROPIC_API_KEY` | Blank in the demo. Set only the keys for the providers you select. |
| `SARVAM_MODEL` | `saarika:v2.5`. Use `saaras:v4` for provider-supplied word timings. |
| `GROQ_MODEL`, `ANTHROPIC_MODEL` | `llama-3.3-70b-versatile`, `claude-haiku-5-5` |
| `DATABASE_URL` | `sqlite:///./storage/shiksha.db`. Set a Postgres URL to use the optional `postgres` Compose profile. |
| `JWT_SECRET` | Blank creates an ephemeral local secret. Use a persistent random secret for any shared instance. |
| `WEB_ORIGIN`, `NEXT_PUBLIC_API_URL` | `http://localhost:3000`, `http://localhost:8000` |
| `ADMIN_EMAILS` | Comma-separated allowlist. Includes the synthetic sender by default. |
| `BIND_ADDRESS` | `127.0.0.1` for local Docker use. |
| `EVAL_RESULTS` | Path to the generated report JSON. Compose uses `/eval/results.json`. |

For local Postgres, set `DATABASE_URL=postgresql+psycopg://shiksha:local-development@postgres:5432/shiksha`, start `docker compose --profile postgres up -d --wait postgres`, and then run `make demo`. A deployed site needs a publicly reachable HTTPS web origin and API URL for other devices to scan cards and use microphone and camera permissions.

## Checks and evaluation

- `make test` runs backend tests with service coverage and frontend unit tests.
- `make lint` runs backend lint, formatting checks and mypy, plus frontend ESLint and TypeScript.
- `make eval` rebuilds [the synthetic evaluation report](eval/report.md). Read it in the app under **Centre insights → Evaluation**.
- With the demo up, run `cd apps/web && npm ci && npx playwright install chromium && npm run test:e2e`. Playwright supports `E2E_BROWSER_EXECUTABLE` for an installed Chrome.
- To refresh generated types while the API is running, run `npm run types:generate` in `apps/web`.
- Run `python eval/asr_bakeoff.py --language mr clip.wav` from a Python environment with the backend dependencies. Supply a matching `clip.txt` and a provider key. Use synthetic audio or consented evaluation recordings.

## Design and review

See [architecture](docs/ARCHITECTURE.md), [API](docs/API.md), [safety](docs/SAFETY.md), [privacy](docs/PRIVACY.md), [decisions](docs/DECISIONS.md), and the [QA checklist](docs/QA.md). Native-speaker primary educators still need to review the 50 draft skill labels, probes, cue words, status headings, and curriculum alignment before field use.
