# Demo QA

## Local verification

- [x] Seeded production demo starts with mock ASR, deterministic extraction and mock back-translation.
- [x] SQLite migrations apply and roll back. The catalogue seed is repeatable.
- [x] API tests cover consent, authenticated review, approval, all three language pairs, QR and PDF access, expiry, revocation, replies and centre transfers.
- [x] The final backend suite passed 25 tests at 86% service coverage. Ruff and the service-level mypy check passed.
- [x] The 30-case synthetic report is generated from hand-labelled fixture files. Untried subtraction stays `not_assessed` in Marathi, Hindi, English and mixed language.
- [x] The production Next.js build emits all requested routes and the web manifest.
- [x] Six Playwright tests at 1440 px and 360 px cover the primary flow, offline reload and sync, language persistence, manifest icons, and recording controls with a simulated microphone.
- [x] Chromium reported zero installation errors in a regular browser profile.

## Before use with real children

- [ ] Native-speaker educators review Hindi and Marathi labels, probes, negation cues and curriculum mapping.
- [ ] Validate Sarvam, Groq and Anthropic with real credentials and consented or synthetic recordings. Measure 60-second audio latency and WER on a representative mix of dialects and backgrounds.
- [ ] Verify Compose and the optional Postgres profile in a Docker environment. Local QA used Windows and SQLite without Docker.
- [ ] Try a physical camera scan, recording and playback on intended devices. Verify that a voice for each card language is installed.
- [ ] Confirm operator procedures for verifiable guardian consent, provisioning, retention, backup erasure and provider data handling.
