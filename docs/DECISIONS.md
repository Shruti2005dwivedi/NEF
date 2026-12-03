# Decisions

- SQLite is the zero-configuration demo database. A Postgres service is available through the optional Compose profile.
- The taxonomy is a draft for primary-school learning handovers. Each entry carries its own educator review flag.
- The database stores share-token digests so a database read does not expose usable share links.
