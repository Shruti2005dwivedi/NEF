# Architecture

## Services

```mermaid
flowchart LR
  Teacher[Sending teacher] --> Web[Next.js PWA]
  Receiver[Receiving teacher] --> Web
  Web <--> Browser[(IndexedDB roster and queued notes)]
  Worker[Service worker] <--> Browser
  Web --> API[FastAPI]
  Worker --> API
  API --> DB[(SQLite or Postgres)]
  API --> Audio[(Private audio storage)]
  API --> Providers[Selected ASR and structured JSON provider]
  API --> PDF[A5 PDF and QR renderer]
  Eval[30 synthetic fixtures] --> Report[Computed JSON and Markdown]
  Report --> API
```

The browser calls FastAPI directly using a configured API origin. The service worker caches the public application shell and immutable Next.js assets. It leaves API responses and public card pages out of its cache. A queued note stays in IndexedDB until the API accepts it. The same submission key makes a retry safe if two tabs or a background worker send it. A failed processing request leaves a draft the teacher can retry.

## Processing and approval

```mermaid
flowchart TD
  Draft[Audio or typed teacher note] --> Consent{Consent recorded}
  Consent -->|Yes| ASR[Transcribe and record quality and timings]
  ASR --> Extract[Extract skill ID, status, quote and confidence]
  Extract --> Evidence[Match quote to transcript and anchor to audio]
  Evidence --> Cue[Require explicit positive evidence]
  Cue --> Negation[Apply negation and untried cues]
  Negation --> Filter[Check fixed output labels]
  Filter --> Back[Verify translated statuses]
  Back --> Review[Teacher reviews observations and card preview]
  Review --> Gate{Consent, quality and translation checks pass}
  Gate -->|Yes| Share[Approve, render and optionally issue a link]
```

Processing claims a draft via a conditional update. The API stores stage snapshots and the review screen polls while processing. An exclusive card approval transition prevents two concurrent approvals from creating separate cards. PDF generation stays behind approval and consent. Translation checks run against the selected language pair at approval.

## Persistent records

```mermaid
erDiagram
  CENTRE ||--o{ TEACHER : assigns
  CENTRE ||--o{ CHILD : hosts
  CENTRE ||--o{ HANDOVER : sends
  CENTRE o|--o{ HANDOVER : receives
  TEACHER ||--o{ HANDOVER : records
  CHILD ||--o{ HANDOVER : has
  HANDOVER ||--o{ OBSERVATION : contains
  SKILL ||--o{ OBSERVATION : categorises
  HANDOVER ||--o{ CARD : renders
  CARD ||--o{ CARD_VIEW : records
  CHILD ||--o{ FOLLOW_UP : receives
  TEACHER o|--o{ FOLLOW_UP : writes
  TEACHER o|--o{ AUDIT_LOG : performs
```

A receiving teacher can add the child to their centre with a valid card and a child code obtained from the sender. Centre membership then controls access to the profile and full timeline. The sending centre retains its own handovers. Public recipients see only the approved projection and can leave an anonymous reply while the share is active.
