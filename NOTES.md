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

## Booking and concurrency
- **Seats are taken with one conditional UPDATE:**
  `UPDATE events SET seats_available = seats_available - :n WHERE id = :id AND seats_available >= :n AND starts_at > :now RETURNING price`.
  The check and the decrement are a single atomic statement, so two users racing for the last seats can't both succeed: Postgres row-locks during the UPDATE, and the second one re-checks `seats_available >= :n` against the committed value. 0 rows updated → the booking is rejected and nothing changed.
  Manual check (12 Dec): Hardik booked the last seat from two tabs logged in as two different accounts; it worked as expected, matching the automated thread test in `test_booking_concurrency.py`.
  - vs `SELECT ... FOR UPDATE`: same safety, but the lock is held across Python round trips and the rules are split between SQL and Python. The conditional UPDATE needs no explicit lock.
  - When 0 rows come back, the service reads the event once to give the *reason* (404 not found / 409 started / 409 not enough seats). That read only builds the error message; it doesn't decide anything.
- **DB CHECK `seats_available >= 0`:** a last line of defence. Even a future bug can't oversell; Postgres refuses the write.
- **Booking stores `unit_price` and `total_price`,** both frozen at booking time, so the receipt stays right after an admin changes the price. Money is `NUMERIC(10,2)` / `Decimal`.
- **`tickets` is a strict integer ≥ 1:** `2.5`, `"2"` and `true` are 422, not silently coerced.
- **Status codes:** malformed input → 422; valid input that conflicts with current state (sold out, already started, already cancelled) → 409; someone else's booking → 403.
- **`GET /api/bookings/me`:** all of the user's bookings including cancelled, newest first, each with an embedded event summary and a server-computed `can_cancel` (confirmed and event not started), so the UI doesn't re-implement the rule. Events are loaded with the bookings in one query, avoiding N+1.
- **Concurrency test** (`tests/test_booking_concurrency.py`): 20 threads, each with its own DB connection, released together by a barrier, each booking 1 of 5 seats. Exactly 5 succeed. Against a naive read-check-write implementation the same test sold 20 tickets for 5 seats, so the test genuinely catches overselling.

## How the work was actually done (say this plainly in the interview)
- Claude wrote most tests and implementations, quickly: a red commit and its green commit are often seconds apart. The red-green order is real (every red was run and seen failing for the right reason), but it was not typed by hand step by step.
- Hardik made the structural decisions (stack, test DB, layout, auth design, migrations, events schema, delete rule, concurrency strategy, seat CHECK, booking price fields, My Bookings shape) and the design direction. Smaller calls (status codes, password minimum, etc.) were Claude's; they're listed in `tasks/todo.md` for Hardik to accept or change.
- Commit notes say who did what. They only claim a review where one actually happened.

## PUT doesn't touch seats (Hardik's decision: 422, not silent ignore)
- The bug: an admin opens the edit form (seats = 10), two tickets get booked (seats = 8), the admin saves, and the form's stale 10 overwrites the 8. Two sold tickets vanish from the count.
- The fix: `PUT /api/events/{id}` takes `EventUpdate`, which has no `seats_available`. Seats change only through bookings, cancellations and `add-seats`, each an atomic SQL increment or decrement.
- Sending `seats_available` in a PUT is a 422 saying "use add-seats" rather than being silently ignored. Hardik: "Silent ignore hides mistakes. I'd rather fail loudly."
- Sold-out events now say "Sold out." instead of "Only 0 seats available".

## Frontend architecture (Hardik's choices)
- **Vite dev proxy:** `/api` is forwarded to `localhost:8000`, so the browser sees one origin and no CORS is needed locally. CORS gets added only if frontend and backend are deployed on different domains.
- **Token in localStorage:** survives a refresh. Trade-off: any script on the page can read it, so an XSS bug would leak it. React escapes rendered text by default, we never use `dangerouslySetInnerHTML`, and tokens expire after 60 minutes. Memory-only storage would log users out on every refresh.
- **TanStack Query:** loading, error and refetch-after-booking come from one well-known library instead of hand-written `useEffect` state on every page.
- **TDD where there's logic:** money and date formatting, ticket states (sold out / few left / started), the book modal's stepper and total, cancel rules, and API error handling are test-first (Vitest + Testing Library). Layout and styling are checked with screenshot reviews at 375px and 1280px instead.
- **Event times are shown in IST** (`Asia/Kolkata`), whatever the viewer's timezone: every venue is in India, and a show's time is the venue's local time.

## Password rules and change password (Hardik's request)
- Passwords need 8+ characters, a letter, a number and a special character. One `StrongPassword` type in `auth/schemas.py` applies to register and to change-password; the frontend checklist mirrors it, but the API is the real gate.
- Login doesn't check the rules, so older accounts can still log in.
- A wrong current password in change-password is **400, not 401**: the token is valid, and the frontend reads any 401 as "session ended" and logs out.
- `python -m app.create_admin` applies the same `StrongPassword` rules when it creates a new user; promoting an existing user leaves their password alone.

## Deleting an event people hold tickets for
- Still a 409, but the message says how many **people** (distinct users with confirmed bookings, not bookings) hold tickets: "Can't delete: 2 people hold tickets for this event." The count runs under the same row lock as before.

## Browser review changes (a review Hardik asked Claude to run)
- One price per event, so cards show "₹X", not "From ₹X". Event codes appear only in Box office.
- Your tickets: upcoming events soonest first, then past ones most recent first. Sorted in the frontend; the API still returns newest booking first.
- Box office is a table from 640px up and stacked cards below that; Edit opens under its own row and focuses the form.

## Demo logins, Docker and the end-to-end test (Hardik's request, 12 Dec)
- **Demo logins in the seed:** `python -m app.seed` also creates `admin@example.com` and `user@example.com` (passwords in the README), from `DEMO_*` settings with defaults. They go through the same `StrongPassword` rules as register, and an existing email is left alone, so re-running never resets a password. Known passwords are fine for a local demo only; `create_admin` is still how real admins are made.
- **`docker compose up --build`:** the API image runs `alembic upgrade head` and the seed before uvicorn, so a fresh volume comes up ready. nginx serves the built frontend and proxies `/api` to the API container, the same single-origin setup as the Vite proxy, so still no CORS. The API port isn't published, so it can't clash with a local `uvicorn` on 8000. `docker compose up -d db` gives the database alone for the manual steps.
- **Playwright test:** one journey (register, book, cancel) in Chromium, in CI against a migrated and seeded API. Selectors are roles and labels, like the unit tests. An early version passed by accident: it checked the event name before the tickets page had loaded and found it on What's on; it now waits for the "Your tickets" heading and checks inside that booking's row.

## Ticket check-in (Hardik's request, 13 Dec, on branch feature/check-in)
- **Code:** `bookings.ticket_code` is `secrets.token_urlsafe(16)`: 16 random bytes, 22 URL-safe characters, unique in the database. It's random, not signed, so it means nothing without the database. That's fine while every scan goes to the API, and cancelling a booking kills its code. Signed tickets would only matter for offline scanning.
- **Migration written by hand:** add the column as nullable, give every existing booking its own code in Python (`secrets`, not SQL `random()`), then make it NOT NULL and unique. `tests/test_migrations.py` runs the real migrations in a scratch Postgres schema with old rows in place, and `alembic check` confirms the models match.
- **Checking in exactly once:** `UPDATE bookings SET checked_in_at = now WHERE ticket_code = :c AND status = 'confirmed' AND checked_in_at IS NULL RETURNING id`. Under Postgres' default READ COMMITTED, a second scan waits on the row lock, then re-checks the WHERE against the committed row and matches nothing. That's the same pattern as booking and cancel, and there's a 10-thread test. Only when nothing matched is the ticket read, to say why: 404, cancelled (409), or already checked in at a time shown in IST (409).
- **Cancel vs check-in:** the cancel UPDATE also requires `checked_in_at IS NULL`, so a cancel racing a check-in can't refund a used ticket.
- **Holder:** users have no name field, so the door sees the email.
- **QR content:** the link to `/admin/check-in/<code>` on the same site. Any phone camera opens it; the page is admin-only, so a customer scanning their own QR just lands on What's on, and a logged-out admin goes through login and back.

## Going live on Render (13 Dec)

- One Blueprint (`render.yaml`): free Postgres, the API from `backend/Dockerfile`, and the frontend as a static site.
- The static site rewrites `/api/*` to the API's URL, so the browser talks to one origin: no CORS code, same as the Vite proxy in dev and nginx in Docker.
- Render gives `postgres://` URLs; `Settings` rewrites them to `postgresql+psycopg://` because we ship psycopg 3, not psycopg2 (tested in `test_config.py`).
- `JWT_SECRET` is generated by Render. `DEMO_ADMIN_PASSWORD` is a secret Hardik typed into Render, so the README's `Admin123!` does not work on the live site.
- Render added a suffix to the API's name (`boxoffice-api-dned`), so the rewrite URL had to be fixed after the first deploy.
- Free-plan limits: the API sleeps after 15 idle minutes (first request is slow) and the database expires after 30 days.
- A GitHub Actions cron (`keep-awake.yml`) pings `/api/health` through the site every 10 minutes, so the free API never reaches its 15-minute sleep. Free: one service always on is ~744 of Render's 750 free hours a month.

## Guest list (Hardik's request, 13 Dec, on branch feature/guest-list)

- `GET /api/admin/events/{id}/bookings`: the event's **confirmed** bookings, oldest first, with holder email, tickets, booked_at and checked_in_at. Cancelled bookings are left out: they aren't coming. 404 for an unknown event (reuses `get_event`), 403 for customers (reuses `require_admin`); those two tests passed straight away, so they are a plain `test:` commit, not a fake red.
- "Holder name" is the email: users have no name field, same as check-in.
- **Counts:** `GET /api/admin/events/attendance` is one `GROUP BY event_id` over confirmed bookings, `SUM(tickets)` for sold and `SUM(tickets) FILTER (WHERE checked_in_at IS NOT NULL)` for in. One request for the whole Box office list instead of one guest-list request per row (N+1). Events with no bookings are simply absent; the client shows `0 · 0 in`.
- "In" counts tickets, not bookings: a booking for 3 that has checked in means 3 people are in, because one QR admits the whole booking.
- Both queries sit under the `['events', …]` query key, so editing, deleting or adding seats refreshes the counts too. A check-in on another device shows up on the next refetch (window focus); no live push.
- Logic tested first in `guestList.ts` (`attendanceLabel`, `guestTotals`), then the panel in the Box office tests: counts, the list with "In at …" / "Not in yet", and the empty state.
- Screenshots at 1280px and 390px caught wrapping (the headings, "Add seats", the event code and the counts) after the extra column; fixed with `whitespace-nowrap`.

## Narrow-phone polish (Hardik's list, 13 Dec)

- **Header at 320px:** for admins the four header items were 20px too wide, so the avatar was cut off. Below 360px only, the nav gaps go from 12px to 6–8px and the link letter-spacing goes from wider to tight. Measured with Playwright: the avatar's right edge now sits exactly on the 16px page margin at 320px, and widths from 360px up are unchanged.
- **Sold column:** the phone label already says "Sold", so the value is now "6 · 1 in", not "SOLD 6 sold · 1 in". On desktop the column heading reads "Sold" in the same way. `attendanceLabel` test changed first (red), then the code.
- **Dates:** a phone may wrap the date, but "8:00 PM" stays on one line (`whitespace-nowrap` span around the time). This is done in the Box office cell only, so `formatEventDate` and its tests are untouched.
- The 320px screenshot also showed "Delete" clipped at the card edge (this was there before), so the row actions now wrap.

## 10 tickets per booking (Hardik's rule, 13 Dec)

- **Per booking, not per user:** someone can book 10, then book again. A per-user total would need a sum over their bookings at booking time; that was not asked for.
- **Backend:** `le=10` on `BookingRequest.tickets`, next to the existing strict `ge=1`, so 11 is a 422 like 0 or 2.5 and the seats are untouched. The UI shows Pydantic's message, "Input should be less than or equal to 10".
- **Frontend:** the + button stops at the lower of seats left and 10. When it is 10 that stops it (more than 10 seats left), the modal says "Up to 10 tickets per booking." The limit lives in two places (schema and modal), with a comment pointing from one to the other; an endpoint to share one number would be more code than the number.

## Slow first login on the live link (13 Dec)

- Hardik noticed logging in on the live link was slow. Measured: the 10-minute GitHub ping had **never fired on schedule** in 10 hours (only my manual run), so the API kept falling asleep and the first login waited for a 30–60s cold start. GitHub's `schedule` is best-effort, and new, quiet repos get runs late or not at all.
- Fixes with no new accounts: the frontend calls `wakeApi()` (a fire-and-forget `GET /api/health`) on page load, so the wake-up overlaps with typing; and the cron moved to :04, :14 etc., away from the top of the hour when GitHub's scheduler is busiest. Neither guarantees the API stays awake. That would need an outside pinger (UptimeRobot, cron-job.org) and a sign-up.
- A warm login is still ~2s: bcrypt cost 12 on Render's 0.1-CPU free instance is ~1.5s of that. Kept at 12; lowering it to save a second on a free server is the wrong trade.


## Footer (Hardik's request, 13 Dec)

- "Built by Hardik Dhawan · GitHub" in `Layout`, so every page has it, including login and register. The layout became a flex column with `main` taking the free space, so the footer sits at the bottom of short pages rather than mid-screen. Measured at 320px and 1280px on login, What's on, Box office and Account: no horizontal overflow.
