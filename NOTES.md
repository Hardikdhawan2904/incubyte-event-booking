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
