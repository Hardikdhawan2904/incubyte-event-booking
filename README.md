# Boxoffice: Incubyte Event Ticket Booking System kata, by Hardik Dhawan

A small ticket booking system built for the Incubyte Software Craftsperson kata.
People sign up, browse what's on, book tickets and cancel them; admins run the box
office (add, edit and delete events, add seats). It was built test-first: the git
history shows a failing test (`(red)`) before each piece of behaviour (`(green)`).

![What's on](docs/screenshots/whats-on.jpg)

## Features

- **Accounts:** register, log in, JWT sessions (60 min).
  - Passwords need 8+ characters, with a letter, a number and a special character, checked by the API and shown as a live checklist.
  - Confirm-password and show-password fields.
  - Account settings with change password.
- **What's on:** upcoming events as tickets.
  - Search by name or venue; filter by category, date (this week or month) and price.
  - Filters live in the URL, so Back works and links can be shared.
- **Booking:** pick a ticket count (1 to 10 per booking) and see the total before confirming.
  - Seats are taken with one atomic SQL update, so two people can't buy the last seat.
  - Sold-out and started events can't be booked.
- **Your tickets:** every booking, soonest event first.
  - Cancel before the event starts, after a confirmation that names the refund; the seats go back on sale.
  - Each valid ticket shows a QR code and its ticket code, to show at the door.
- **Box office (admin):** add, edit (seats excluded on purpose, see NOTES.md) and delete events, and add seats.
  - An event that people hold tickets for can't be deleted.
  - Each event shows a Sold count, "N · M in" (tickets sold, tickets checked in), from one grouped query for the whole list.
  - **Guests** opens the event's guest list: each confirmed booking's email, ticket count and whether it's in yet, with totals, or "No bookings yet."
- **Check-in at the door (admin):** scanning a ticket's QR opens its check-in page, or the code can be typed into Box office.
  - The page says whether the ticket is valid, already checked in (and when), cancelled or invalid.
  - A ticket checks in exactly once: one conditional SQL update, so two scans at the same moment can't both pass.
  - A checked-in ticket can no longer be cancelled.

All times are stored in UTC and shown in IST.

## Stack

| | |
|---|---|
| Backend | Python 3.13, FastAPI, SQLAlchemy 2, Alembic, PostgreSQL 17, PyJWT, bcrypt |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router 7, TanStack Query |
| Tests | pytest + pytest-cov against a real Postgres test DB; Vitest + Testing Library |

## Run it locally

**With Docker only** (database, API and frontend):

```bash
cp .env.example .env          # then set JWT_SECRET to a long random string
docker compose up --build     # app on http://localhost:8080
```

The API container runs the migrations and the seed before it starts, so the app opens with
18 sample events and these demo logins (change them with `DEMO_*` in `.env`):

| Role | Email | Password |
|---|---|---|
| Admin (Box office) | `admin@example.com` | `Admin123!` |
| Customer | `user@example.com` | `User1234!` |

**Or step by step** (you need Docker, Python 3.13 and Node 22):

```bash
# 1. Database (Postgres on localhost:5434, plus an events_test DB for the tests)
cp .env.example .env          # then set JWT_SECRET to a long random string
docker compose up -d db

# 2. Backend (http://127.0.0.1:8000, API docs at /docs)
cd backend
python -m venv .venv
.venv/Scripts/activate        # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
alembic upgrade head
python -m app.seed            # 18 sample events (dated relative to today) and the demo logins above
python -m app.create_admin you@example.com   # optional: a real admin (or promote an existing user)
uvicorn app.main:app --reload

# 3. Frontend (http://localhost:5173; /api is proxied to the backend)
cd ../frontend
npm install
npm run dev
```

## Tests

```bash
cd backend && pytest --cov=app      # 146 tests, 99% coverage
cd frontend && npm test             # 110 tests
cd frontend && npm run e2e          # Playwright: book and cancel; book and check in (needs the API running and seeded;
                                    # first time: npx playwright install chromium)
```

Full output: [docs/test-report.txt](docs/test-report.txt).

GitHub Actions ([`.github/workflows/tests.yml`](.github/workflows/tests.yml)) runs both suites on every push, against a real Postgres 17, and fails if backend coverage drops below 95%. It also runs the frontend lint and build, and the Playwright tests against a seeded API in Chromium.

## API

| Method | Path | Who |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | anyone |
| GET | `/api/auth/me` | logged in |
| POST | `/api/auth/change-password` | logged in |
| GET | `/api/events`, `/api/events/search` | logged in |
| POST | `/api/events` | admin |
| PUT / DELETE | `/api/events/{id}` | admin |
| POST | `/api/events/{id}/add-seats` | admin |
| POST | `/api/events/{id}/book` | logged in (1 to 10 tickets) |
| GET | `/api/bookings/me` | logged in |
| POST | `/api/bookings/{id}/cancel` | the booking's owner |
| GET | `/api/admin/check-in/{code}` | admin |
| POST | `/api/admin/check-in/{code}` | admin |
| GET | `/api/admin/events/{id}/bookings` (guest list) | admin |
| GET | `/api/admin/events/attendance` (sold / checked in per event) | admin |

## Design decisions

The reasoning behind each choice (schema, auth, concurrency on seat booking,
error codes) is in [NOTES.md](NOTES.md). The visual direction is in
[docs/design-brief.md](docs/design-brief.md).

## Trade-offs and what I'd do next

- **Token in localStorage, not an httpOnly cookie.** It survives a refresh and keeps the API stateless and simple, but any script on the page could read it, so an XSS bug would leak it. React escapes output, there is no `dangerouslySetInnerHTML`, and tokens expire after 60 minutes. Next: an httpOnly, SameSite cookie with CSRF protection, plus refresh tokens.
- **No pagination.** Lists return everything, which is fine for tens of events. Next: `limit`/`offset` (or cursor) on `/api/events`, search and bookings.
- **No payments or email.** A booking is confirmed straight away and nothing is sent. Next: a payment provider with a pending status until it confirms, and a confirmation email with the ticket.
- **Box office lists only upcoming events**, because it uses the same endpoint as customers. Past events can't be seen or tidied up from the UI. Next: an admin-only list with a past/upcoming toggle.
- **Check-in needs a connection, and the code is a random token, not a signed ticket.** Every scan asks the API, so the door can't check people in offline, and a ticket is only as good as the database row it points to. That keeps revocation simple (cancel the booking and the code stops working) and the code unguessable (16 random bytes). Next: signed tickets (for example a JWT or an HMAC over the booking) that a scanner app can verify offline and sync later, and a camera scanner inside Box office.
- **Demo logins are seeded with known passwords.** Fine for a local demo; anywhere public they must be set through `DEMO_*` or left out, and real admins created with `create_admin`.
- **Deploy:** everything runs on Render from one Blueprint. The static site forwards `/api` to the API, so the browser sees one origin and no CORS is needed. `JWT_SECRET` is generated by Render, the database URL comes from the Render database, and migrations run when the API container starts. For real traffic: a paid always-on instance, a database that doesn't expire, and migrations as a separate release step.

## Screenshots

| | |
|---|---|
| ![Book modal](docs/screenshots/book-modal.jpg) | ![Your tickets](docs/screenshots/your-tickets.jpg) |
| ![Box office](docs/screenshots/box-office-admin.jpg) | ![Phone, 375px](docs/screenshots/phone-375.png) |
| ![Log in](docs/screenshots/login.png) | ![Create an account](docs/screenshots/register.png) |

## My AI Usage

**Tools:** Claude Code (Claude Opus) in the terminal, with Claude in Chrome for
screenshot reviews.

**How I used it:**
- Claude wrote most of the code, test-first.
- I made the design decisions at each key choice: stack, schema, auth, how seats are taken, the 422 for seats on edit, and the password rules.
- I had Claude run browser reviews of the customer pages and of Box office in Chrome; it found the issues and fixed them test-first.
- Every AI-assisted commit has a `Co-authored-by: Claude` trailer and a note saying what Claude did and what I did.
- The raw chat logs are in [`prompts/`](prompts/).
- One session also contained unrelated personal job-search conversation; only its Incubyte turns are included, unedited.

**Reflection**

I used Claude Code for most of the typing in this project: tests, implementation, the frontend code, and browser reviews at phone and desktop widths. My role was to make the decisions and check that the result was honest and correct. On the backend I chose the stack (FastAPI, PostgreSQL), the auth design, blocking deletes with 409 instead of cascading, Decimal prices, and rejecting seats_available on PUT with a 422. On the frontend I set the design direction: I studied Dice, Luma and District and picked what to take from each (black pill buttons, condensed uppercase headlines, Luma-style ticket rows, Indian price and date formats). I then used the app myself on laptop and phone, asked for changes where something felt off, and checked the fixes, alongside the browser reviews I had Claude run.

The most useful lesson was that AI output needs supervising, not just accepting. Early on, Claude's commit messages said I had "reviewed" or "chosen" things I hadn't, so I had it rewrite the history so that every credit line is true. Strict red-green TDD made that supervision practical: every behaviour has a test that was seen failing first, so I could trust what was built without reading every line as it was written.

Testing in a real browser caught things the unit tests didn't: an admin table that overflowed to 559px on phones, an edit form opening off-screen, and a stale server process serving old code. Next time I would run the manual tests myself earlier, instead of after the features were built.

I drafted this reflection with Claude's help, from my own notes on the project, and edited it.

## Live demo

**https://boxoffice-bgpr.onrender.com** (Render free plan, set up by [`render.yaml`](render.yaml): Postgres, the API in Docker, and the frontend as a static site that forwards `/api` to the API).

- The customer demo login above works there. The live admin password is not the one above; it is set as a secret on Render and given in the submission form.
- On the free plan the API sleeps after 15 minutes idle. A scheduled GitHub Action ([`keep-awake.yml`](.github/workflows/keep-awake.yml)) pings it every 10 minutes, but GitHub runs schedules on a best-effort basis and sometimes skips them for hours. The site also pings the API the moment it opens, so if it was asleep it wakes while you're still typing; even so, the first login after a quiet spell can take about a minute. The free database expires after 30 days.
