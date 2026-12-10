# Design decisions (interview prep)

Each entry: what was decided, and why.

## Stack: FastAPI + SQLAlchemy 2 + PostgreSQL 17 (docker compose)
- FastAPI: type-hinted request validation via Pydantic gives 422s for free; dependency injection makes auth and clock easy to swap in tests.
- Postgres over SQLite: real row-level locking and conditional `UPDATE`s, which matters for the seat-decrement concurrency rule.

## Tests run against a separate Postgres database (`events_test`)
- Same engine as production, so constraints, `Numeric` and locking behave identically. A test that passes on SQLite could hide a Postgres-only bug, and vice versa.
- Trade-off: Docker must be running to test, and it is slower than SQLite. Acceptable for this size.
- The test DB is created by `docker/create-test-db.sql` on the container's first start.

## Layout: feature folders, HTTP split from business logic
```
backend/app/
  core/      config, db session, security (hashing, JWT)
  auth/      router.py, service.py, models.py, schemas.py
  events/    same
  bookings/  same
```
- `router.py` only translates HTTP <-> Python (status codes, parsing). `service.py` holds the business rules and is testable without HTTP.
- No repository layer: the SQLAlchemy `Session` already is a unit-of-work/repository abstraction; wrapping it again would add a file per feature with no second implementation.

## Dependencies pinned to exact versions
- Reviewer installs exactly what was tested.

## Auth
- **Admins are created only by a CLI seed script** (`python -m app.create_admin`). `POST /api/auth/register` always creates a normal user, so no one can make themselves admin through the API.
- **`is_admin` boolean**, not a role enum: the spec has exactly two roles. An enum would be code for a need that doesn't exist.
- **JWT: HS256, 60 min, `sub` = user id only.** The role is loaded from the DB on every request, so demoting an admin takes effect immediately. The cost is one primary-key lookup per request. No refresh tokens (out of scope).
- Passwords: bcrypt (salted, deliberately slow). Login returns the same 401 for unknown email and wrong password, so it doesn't reveal which emails are registered.

## Migrations: Alembic from the start
- The schema's history is versioned like code. Tests build the schema with `create_all` once per session for speed, then `TRUNCATE` all tables after each test.
- TRUNCATE rather than rolling back a transaction: the concurrency test needs real commits from several connections, and a rollback-per-test trick would hide those.

## Postgres on host port 5434
- Port 5432 is taken by a native Postgres service on the dev machine, and 5433 by another container. Docker maps the project DB to 5434 so it never collides with them; change it in `docker-compose.yml` and `.env` if needed.

## Events schema
- **Price: `NUMERIC(10,2)` + Python `Decimal`.** Exact; floats can't represent 0.1. JSON serialises it as a string ("499.00") so no precision is lost on the wire.
- **Category: Python `Enum` + `sa.Enum(Category, native_enum=False, create_constraint=True)`.** Stored as VARCHAR with a CHECK constraint, so the DB rejects bad values on any path, not just via the API, and without a Postgres ENUM type (which needs `ALTER TYPE` migrations to change). Note: SQLAlchemy 2 defaults `create_constraint` to False, so it must be set explicitly or there's no CHECK at all.
- **Deleting an event with confirmed bookings → 409.** Users' bookings and payment history are protected; an event with no bookings or only cancelled ones can be deleted.
- **Event code: admin-supplied, trimmed + uppercased, 3–20 of A–Z, 0–9, `-`.** Normalising first makes the DB unique constraint case-insensitive for free ("abc" and "ABC" collide).
- `starts_at` is `timestamptz`; the API only accepts timezone-aware datetimes, so "is it in the past?" is never ambiguous.

## Errors: domain exceptions, mapped to HTTP in one place
- Services raise plain exceptions (`EventNotFound`, `DuplicateEventCode`, ...) that carry the user-facing message and know nothing about HTTP.
- `app/main.py` holds one `ERROR_STATUS` table mapping each exception to a status code. Routers have no try/except, and the services can be tested and reused without FastAPI.
- Unique rules (email, event code) are enforced by DB unique indexes, not by a SELECT first. Check-then-insert has a race: two requests can both see "free" and both insert. Only the specific constraint name is translated; any other DB error still surfaces as a 500 instead of being mislabelled.
