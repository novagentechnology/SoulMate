# SoulMate Local Infrastructure (`BE-04`)

Isolated local Docker Compose infrastructure for backend development and integration testing.

## Services
- **`mongodb` (`mongo:8.0.10`):** Single-node replica set (`rs0`) bound to `127.0.0.1:27017` with idempotent `rs.initiate()` healthcheck.
- **`redis` (`redis:8.0.2-alpine`):** Password-protected Redis bound to `127.0.0.1:6379`.

## Commands
- **Validate config:** `docker compose config`
- **Start:** `docker compose up -d --wait`
- **Teardown (preserving volumes):** `docker compose down`
- **Teardown (clean isolated test):** `docker compose -p soulmate-test down -v`
