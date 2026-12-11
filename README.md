# Stagepass · Event Ticket Booking System

A full-stack event ticket booking app built as a TDD kata. Users register, browse upcoming events, search and filter them, book tickets and cancel bookings. Admins manage events and seat capacity.

- **Backend:** Node.js, TypeScript, Express 5, SQLite (Node's built-in `node:sqlite`, stored in a file), JWT auth, bcrypt
- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router, HTML5/CSS3
- **Tests:** Vitest, Supertest (API) and Testing Library (UI): **181 tests, all passing**

**Repository:** https://github.com/Shikhar8888/event-ticket-booking

## Screenshots

| | |
|---|---|
| ![Events dashboard](docs/screenshots/03-events-dashboard.png) **Events dashboard** | ![Booking dialog](docs/screenshots/04-booking-dialog.png) **Choose number of tickets** |
| ![Search and filters](docs/screenshots/06-search-and-filters.png) **Search and filters** | ![My bookings](docs/screenshots/08-my-bookings.png) **My bookings (cancelled one shown)** |
| ![Admin dashboard](docs/screenshots/09-admin-dashboard.png) **Admin: edit, add seats, delete** | ![Admin create event](docs/screenshots/10-admin-create-event.png) **Admin: new event form** |
| ![Duplicate code error](docs/screenshots/12-admin-duplicate-code-error.png) **Duplicate event code rejected** | ![Cancel confirmation](docs/screenshots/07-cancel-confirmation.png) **Cancel confirmation** |
| ![Login](docs/screenshots/01-login.png) **Login** | ![Register](docs/screenshots/02-register.png) **Register** |
| ![Mobile events](docs/screenshots/13-mobile-events.png) **Mobile: events** | ![Mobile bookings](docs/screenshots/14-mobile-my-bookings.png) **Mobile: my bookings** |

## Features

**Users**
- Register and log in (JWT); session survives a page refresh; automatic logout when the token expires
- Dashboard of upcoming events, soonest first
- Search by text (name, venue, code, description) and filter by category, venue, date range and price range
- **Book** button lets you choose how many tickets (up to 10, never more than the seats left); it is disabled when the event is sold out or has started
- **My Bookings** lists every booking with the price actually paid; **Cancel** appears only while a booking is confirmed and the event has not started

**Admins**
- Create, edit and delete events; add seats to an event
- Duplicate event codes are rejected with a clear message

## Business rules (all enforced by the API and covered by tests)

| Rule | Behaviour |
|---|---|
| Unique event code | Case-insensitive; duplicates on create **and** update return `409` |
| Ticket count | Must be a whole number ≥ 1 and ≤ seats available, otherwise `400` and seats are unchanged |
| No past events | Booking an event that has started returns `400` |
| Booking record | Stores user, event, tickets, unit price at booking time, total (computed in integer cents), booked-at time, status (`confirmed`/`cancelled`) |
| Cancellation | Owner only (`403` otherwise), only before the event starts, never twice (`409`); returns tickets to the seats available |
| Roles | Registration always creates a regular user; a client cannot self-assign `admin` |

Booking and cancelling run inside a SQLite transaction, and seats are taken with a guarded `UPDATE ... WHERE seats_available >= ?`, so seats can never go negative.

## API

All routes except `/api/auth/*` and `/api/health` require `Authorization: Bearer <token>`. Errors look like `{ "error": { "code": "...", "message": "..." } }`.

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | public | `{ name, email, password }` |
| POST | `/api/auth/login` | public | `{ email, password }` → `{ token, user }` |
| GET | `/api/events` | user | Upcoming events |
| GET | `/api/events/search` | user | Query: `q`, `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice` |
| GET | `/api/events/:id` | user | One event |
| POST | `/api/events` | admin | Create event |
| PUT | `/api/events/:id` | admin | Update event (partial) |
| DELETE | `/api/events/:id` | admin | Delete event |
| POST | `/api/events/:id/book` | user | `{ "tickets": 2 }` |
| POST | `/api/events/:id/add-seats` | admin | `{ "seats": 50 }` |
| GET | `/api/bookings/me` | user | The logged-in user's bookings |
| POST | `/api/bookings/:id/cancel` | owner | Cancel a booking |

Each event has: `id`, `code`, `name`, `venue`, `category` (concert, conference, sports, theatre, comedy, festival, other), `startsAt` (ISO date-time), `ticketPrice`, `seatsAvailable` (plus an optional `description`).

## Architecture

```
backend/src
  app.ts                 composition root (dependency injection)
  routes/                HTTP only: parse request, call a service, send response
  services/              business rules (AuthService, EventService, BookingService)
  repositories/          SQL only (users, events, bookings)
  middleware/            authenticate, requireAdmin, error handler
  db/database.ts         schema + transaction helper
  clock.ts               injectable clock so time rules are testable
frontend/src
  api/                   typed API client + context
  auth/                  session storage + AuthContext
  components/            EventCard, dialogs, filters, toasts, layout
  pages/                 Events, My Bookings, Login, Register
  lib/eventRules.ts      the same booking/cancel rules, mirrored for the UI
```

Design choices: layered architecture with constructor injection (Single Responsibility, Dependency Inversion); prices stored as integer cents to avoid floating-point errors; `Clock` abstraction so "event has started" can be tested without sleeping.

## Running locally

**Requirements:** Node.js **22.13 or newer** (uses the built-in `node:sqlite`; developed on Node 24) and npm. No database server to install.

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # optional; sensible defaults exist
npm run seed                # creates demo accounts and 8 upcoming events
npm run dev                 # API on http://localhost:4000
```

`npm run seed` prints the demo logins:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin@12345` |
| User | `demo@example.com` | `Demo@12345` |

The admin account is created from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (see `.env.example`), because registration only ever creates regular users. Data is stored in `backend/data/event-booking.db`.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

In development Vite proxies `/api` to `http://localhost:4000`. To point at a hosted API instead, set `VITE_API_URL` (see `frontend/.env.example`) and run `npm run build`.

### Configuration (backend `.env`)

`PORT`, `DATABASE_PATH`, `JWT_SECRET` (required when `NODE_ENV=production`), `JWT_EXPIRES_IN`, `CORS_ORIGIN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `STATIC_DIR` (serve a built frontend from the API).

## Deploying (demo)

The API can also serve the built React app, so the whole project runs as **one web service**. `render.yaml` is a ready-made [Render](https://render.com) Blueprint:

1. Push this repo to GitHub (done).
2. In Render choose **New → Blueprint**, select this repository and apply. Render builds the frontend and backend, generates a `JWT_SECRET`, and starts the app with `npm run start:demo`.
3. On every start the demo data is seeded (idempotent), so the demo logins from the table above work immediately.

Notes: the free plan has an ephemeral disk, so the SQLite file is recreated and re-seeded after a restart or redeploy. That is fine for a demo; for real use, attach a persistent disk and point `DATABASE_PATH` at it. The same settings work on any Node host: build both apps, set `STATIC_DIR=../frontend/dist`, and run `npm run start:demo` (or `npm start` to skip seeding) from `backend`.

## Tests

```bash
cd backend  && npm test            # or: npm run test:coverage
cd frontend && npm test            # or: npm run test:coverage
```

### Test report

| Suite | Test files | Tests | Result | Statement coverage | Branch coverage |
|---|---|---|---|---|---|
| Backend (API, services, config, static hosting) | 8 | 127 | ✅ all passed | 97.4% | 94.8% |
| Frontend (rules, API client, components, pages) | 8 | 54 | ✅ all passed | 87.6% | 83.9% |
| **Total** | **16** | **181** | ✅ | | |

Full console output, including per-file coverage, is saved in [docs/backend-test-output.txt](docs/backend-test-output.txt) and [docs/frontend-test-output.txt](docs/frontend-test-output.txt).

Backend tests exercise the real Express app over HTTP (Supertest) against a fresh in-memory SQLite database per test, with a controllable clock. The running application uses a SQLite **file**.

### TDD history

Each feature was developed as red → green (→ refactor) and the commit log shows it, for example:

```
test: add failing specs for user registration and login (red)
feat: implement user registration and login with JWT (green)
test: add failing specs for event CRUD and admin authorization (red)
feat: implement event CRUD with admin authorization (green)
test: add failing specs for event search and filtering (red)
feat: implement event search ... (green)
test: add failing specs for booking tickets and adding seats (red)
feat: implement ticket booking and admin add-seats (green)
test: add failing specs for listing and cancelling bookings (red)
feat: implement my-bookings listing and booking cancellation (green)
refactor: extract hasStarted rule shared by booking and cancellation
```

Run `git log --oneline` to see the full sequence, backend and frontend.

## My AI Usage

### Which AI tools I used

I used one AI tool for this project: **Claude Code** (Anthropic's CLI/VS Code coding agent, running the Claude Opus model). I did not use Copilot, ChatGPT or Gemini. The full conversation is included in the [`prompts/`](prompts/) folder, exactly as the tool saved it.

### How I used it

I gave Claude Code the assessment PDF and asked it to complete the kata. In practice that meant it did most of the hands-on work, under my direction:

- **Planning and architecture:** it chose the stack and the layered structure (routes → services → repositories), and decided details like storing prices in cents, using an injectable clock, and using SQLite's built-in driver so nothing native has to be compiled.
- **Tests first:** for each backend feature it wrote the failing test file, I could see it fail, it was committed as a "(red)" commit, and then it wrote the implementation as a "(green)" commit. It did the same for the frontend rules, API client, components and pages.
- **Implementation:** it wrote the Express API, SQL, validation, the React components, and the Tailwind styling and layout.
- **Debugging:** it fixed problems found along the way, for example mangled backslash escaping in the SQL `LIKE` code (switched to a different escape character), a TypeScript setting that rejected parameter properties, and an admin header that showed "Administrator" twice.
- **Verification:** it ran the app in headless Chrome, clicked through every flow (register, book, search, cancel, admin create/edit/add-seats, duplicate-code error, mobile layout), and captured the screenshots in this README.
- **Git and docs:** it made the commits, with the AI co-author trailer on every one, created the GitHub repository, and drafted this README.

My own part was setting the goal, choosing options when asked (public repo plus a bundle, logging in to GitHub), looking over the results and screenshots, and deciding what to submit. I did not hand-write the application code, so I want to be upfront that nearly all of the code and tests are AI-generated.

### Reflection

AI made this far faster than I could have done alone. The full-stack scope (API, database, auth, tests, a polished responsive UI, and documentation) is a lot for one assessment, and the agent handled the boilerplate and the repetitive parts quickly. What I valued most was how well it fits TDD. Having the tests written and failing before the code, then watching them go green, gave me a clear way to check that each business rule from the brief was really covered (seat counts, no booking past events, cancellation rules, unique codes).

The risks are real, though. Because I did not write the code myself, my understanding is only as deep as the time I spend reading it, so I need to read it and be able to explain it in the interview rather than trust it blindly. The AI also makes mistakes: it produced broken escaping and a few type errors that only showed up when the tests or compiler ran. Tests it writes for its own code can share its blind spots, so passing tests are not proof of correctness. I treated the running app and the real browser walkthrough as an independent check for that reason. Finally, I learned that the quality of the result depends on clear requirements; the assessment's explicit business rules made it much easier to get this right than a vague brief would have.

If I did it again I would write more of the test cases myself and review each commit as it happens, so I stay closer to the design.

## Submission notes

- Git history was created fresh for this kata; the first commit is dated after I received the assessment.
- AI co-authorship is recorded in every commit message with a `Co-Authored-By` trailer.
