# Boxoffice: event ticket booking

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
- **Booking:** pick a ticket count and see the total before confirming.
  - Seats are taken with one atomic SQL update, so two people can't buy the last seat.
  - Sold-out and started events can't be booked.
- **Your tickets:** every booking, soonest event first.
  - Cancel before the event starts, after a confirmation that names the refund; the seats go back on sale.
- **Box office (admin):** add, edit (seats excluded on purpose, see NOTES.md) and delete events, and add seats.
  - An event that people hold tickets for can't be deleted.

All times are stored in UTC and shown in IST.

## Stack

| | |
|---|---|
| Backend | Python 3.13, FastAPI, SQLAlchemy 2, Alembic, PostgreSQL 17, PyJWT, bcrypt |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router 7, TanStack Query |
| Tests | pytest + pytest-cov against a real Postgres test DB; Vitest + Testing Library |

## Run it locally

You need Docker, Python 3.13 and Node 22.

```bash
# 1. Database (Postgres on localhost:5434, plus an events_test DB for the tests)
cp .env.example .env          # then set JWT_SECRET to a long random string
docker compose up -d

# 2. Backend (http://127.0.0.1:8000, API docs at /docs)
cd backend
python -m venv .venv
.venv/Scripts/activate        # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
alembic upgrade head
python -m app.seed            # 14 sample events, dated relative to today
python -m app.create_admin you@example.com   # makes (or promotes) an admin
uvicorn app.main:app --reload

# 3. Frontend (http://localhost:5173; /api is proxied to the backend)
cd ../frontend
npm install
npm run dev
```

## Tests

```bash
cd backend && pytest --cov=app      # 111 tests, 99% coverage
cd frontend && npm test             # 82 tests
```

Full output: [docs/test-report.txt](docs/test-report.txt).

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
| POST | `/api/events/{id}/book` | logged in |
| GET | `/api/bookings/me` | logged in |
| POST | `/api/bookings/{id}/cancel` | the booking's owner |

## Design decisions

The reasoning behind each choice (schema, auth, concurrency on seat booking,
error codes) is in [NOTES.md](NOTES.md). The visual direction is in
[docs/design-brief.md](docs/design-brief.md).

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

**Reflection:**

> _TODO(Hardik): write this in your own words: what worked, what you had to
> correct, and what you'd do differently._

## Live demo

_Not deployed yet._
