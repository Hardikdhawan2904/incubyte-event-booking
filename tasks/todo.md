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
- [ ] login: bad credentials → 401
- [ ] current-user dependency: missing/invalid token → 401
- [ ] admin dependency: non-admin → 403

## 2. Events (admin CRUD)
- [ ] create event (admin) → 201
- [ ] duplicate event code on create → 409
- [ ] update event; duplicate code on update → 409; 404 unknown id
- [x] delete event; 404 unknown id
- [ ] delete blocked (409) while confirmed bookings exist
- [x] category restricted to concert/conference/sports/theatre; price as Decimal

## 3. Listing & search
- [x] `GET /api/events` returns upcoming only (injected clock)
- [x] search: name, venue, category, date range, price range (one test each)

## 4. Booking
- [ ] tickets 0 / negative / non-integer / > available → rejected, seats unchanged
- [ ] past event → rejected
- [ ] booking stores user, event, tickets, total price, booked_at, status=confirmed
- [ ] seats decremented atomically (conditional UPDATE); concurrency test

## 5. Add seats (admin, positive int only)
## 6. My bookings
## 7. Cancel: owner only (403), before start only, not twice, seats returned
## 8. Coverage ≥ 90%, test report → docs/test-report.txt

## Review
(filled in at the end)
