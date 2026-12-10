# Backend TDD plan

Every behaviour gets its own commits: `test: ... (red)`, then `feat: ... (green)`, then `refactor: ...` if needed.

## 0. Skeleton
- [x] git init, .gitignore, .env.example, docker-compose (Postgres 17 + events_test DB)
- [x] venv + pinned requirements
- [x] Health check `GET /api/health` (red → green)
- [x] Test DB fixture: schema per session, TRUNCATE per test on `events_test`

## 1. Auth
- [x] register: 201, password stored hashed
- [x] register: duplicate email → 409 (case-insensitive)
- [x] register: invalid email / password <8 chars or >72 bytes → 422
- [x] Alembic initial migration (users)
- [x] login: returns JWT
- [x] login: bad credentials → 401
- [x] current-user dependency: missing/invalid token → 401
- [x] admin dependency: non-admin → 403

## 2. Events (admin CRUD)
- [x] create event (admin) → 201
- [x] duplicate event code on create → 409
- [x] update event; duplicate code on update → 409; 404 unknown id
- [x] delete event; 404 unknown id
- [x] delete blocked (409) while confirmed bookings exist
- [x] category restricted to concert/conference/sports/theatre; price as Decimal

## 3. Listing & search
- [x] `GET /api/events` returns upcoming only (injected clock)
- [x] search: name, venue, category, date range, price range (one test each)

## 4. Booking
- [x] tickets 0 / negative / non-integer / "2" / true → 422, seats unchanged
- [x] more than available → 409, seats unchanged; booking exactly the remaining seats works
- [x] started or past event → 409
- [x] booking stores user, event, tickets, unit + total price, booked_at, status=confirmed
- [x] atomic conditional UPDATE; 20-thread concurrency test (fails against a naive version)
- [x] DB CHECK seats_available >= 0 (hand-written migration)
- [x] delete event blocked (409) while confirmed bookings exist (row lock)

## 5. Add seats
- [x] admin only, strict positive int, atomic SQL increment

## 6. My bookings
- [x] mine only, newest first, incl. cancelled, event summary, can_cancel, no N+1

## 7. Cancel
- [x] owner only (403), before start (409), not twice (409), seats returned
- [x] 10-thread double-cancel race returns seats once (fails against a naive version)

## 8. Wrap-up
- [x] Coverage: 99% (97 tests)
- [x] Manual smoke test of the running API against the real DB
- [ ] CORS for the frontend origin (add with the frontend)
- [ ] Save pytest + coverage output to docs/test-report.txt (at the end, with final numbers)

## 9. Submission
- [ ] Copy raw session logs into prompts/. Redact only: secrets, local paths, and personal details unrelated to the kata (CGPA, EY test date, job-search info that leaked in from CLAUDE.md). Leave everything else untouched.
- [ ] README describes the project in our own words (ASSESSMENT.md is not published)

## Review
- Backend: every endpoint and business rule in ASSESSMENT.md is implemented test-first.
- Uncovered lines (1%) are production-only: real clock, real DB session, and re-raising unexpected DB errors.
- Next: frontend (React + Vite + TS + Tailwind), README, prompts/ export.
