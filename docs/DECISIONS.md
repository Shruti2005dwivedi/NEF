# Decisions

| Choice | Reason and consequence |
| --- | --- |
| Keyless default | Mock ASR accepts typed notes and the three synthetic samples. Rule-based extraction and mock back-translation keep the demo offline and reproducible. New recordings require live ASR or a typed replacement. |
| Provider timing | Saarika returns chunk or segment timings. FFmpeg prepares up-to-28-second chunks to meet its 30-second REST limit. Saaras v4 and Groq Whisper can return word timings. Times are left absent when the provider provides no reliable alignment. [Sarvam timing documentation](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/how-to/word-level-timestamps) · [Groq speech-to-text documentation](https://console.groq.com/docs/speech-to-text) |
| Structured extraction | Groq JSON mode and Anthropic structured outputs pass through the same strict Pydantic schema and validators. The API stores the original structured intermediate. Displayed evidence is grounded in the transcript. |
| Translation gate | Mock mode recognizes the fixed status headings. Live modes batch status interpretations for the selected languages. Approval checks translations again against reviewed rows. |
| One assigned centre per teacher | Teacher provisioning determines the centre. Onboarding shows the assigned centre. Moving a child requires an active card, a distinct receiving centre and a separate child code. |
| Offline scope | Browsers with Background Sync can submit queued notes from the service worker. Other browsers retry when the PWA is open and returns online. The same teacher-scoped key avoids duplicate handovers. |
| Sharing | A signed token grants time-limited access and its digest is stored. A six-character code works with the same expiry and revocation. Creating a replacement invalidates previous credentials. An active PDF QR opens the card and its read-aloud control. |
| Data and demo | SQLite is the zero-configuration database. Postgres is optional. Synthetic accounts and handovers are seeded only by the demo or explicit seed command. |
| Evaluation baseline | The baseline is a deterministic proxy for the specified naive Hindi prompt. It makes the failure mode visible without a key and without sending or generating free-form text about a real child. Scores compare behaviour on fixtures, not live provider accuracy. |
| Taxonomy | Labels and activities are original draft text based on primary-school skill areas. Native-speaker educators need to check curriculum mapping and regional usage before deployment. |
| Deployment | Compose builds a production frontend with the chosen API origin. The project also includes a no-Docker launcher for a local demo. An in-process public rate limiter and local media directory suit the single-process demo. |
