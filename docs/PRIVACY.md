# Privacy

Shiksha Setu is designed for a narrowly scoped learning handover. A centre should explain in the guardian’s language what is recorded, who may see it, whether external services process it, and how to stop sharing. The teacher’s consent field records a decision. A field deployment needs an appropriate way to obtain and demonstrate verifiable guardian consent. The project takes inspiration from the children’s data safeguards in Section 9 of India’s DPDP Act 2023. [India Code, Digital Personal Data Protection Act 2023](https://www.indiacode.nic.in/bitstream/123456789/22037/1/a2023-22.pdf#page=11)

| Data | Access and lifecycle |
| --- | --- |
| First name, generated child code, age band and home language | The current centre can view the profile. No surname, photo or precise location is requested. |
| Teacher audio, typed note, transcript, evidence and pipeline trace | Stored separately from the public projection. The sender reviews raw evidence. Teachers should omit names and contact information from notes. |
| Approved card | Anyone holding an active link or short code can see the first name, sending centre, fixed skill labels and probes. Links last one to seven days. Approval, withdrawal, expiry and revocation are checked by the API. |
| Follow-up note | Appended to the child’s timeline. A public reply may be anonymous. |
| Browser offline data | The recording device holds pending notes, a cached centre roster and the current sync session. Sign-out removes the background-sync credential. Browser storage and cached rosters can remain on shared devices. |

Guardians can ask their centre to withdraw consent, revoke online access, export the child record or delete it. Deletion removes the child’s server records and media files. Already printed, downloaded or externally transmitted copies remain outside the application’s control. A local queue on another device can persist until it is cleared, even though revoked consent prevents upload.

Live ASR sends the audio to the selected ASR provider. Live structured extraction sends the teacher’s transcript and skill catalogue to the selected model. The back-translation adapter sees fixed label text only. The demo uses local providers. Enable external processing only with an appropriate consent and provider-data arrangement.

A field deployment needs documented retention and backup expiry, consent verification, authorized centre account provisioning, an operator contact, and operational access controls. The local public rate limiter keeps counters for a single API process. Use an ingress or shared rate limiter for multiple workers.
