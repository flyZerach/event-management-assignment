# Event Ticket Booking System

A full-stack event ticket booking application built for the Event Ticket Booking System assessment. It uses an Express and TypeScript API, PostgreSQL with Prisma, and a React, Vite, TypeScript, and Tailwind frontend.

## Features

- Public registration and login. Registration always creates a `USER`; passwords are bcrypt hashed and never returned. Login returns an expiring signed JWT.
- Authenticated upcoming event listings with search by name, venue, category, date range, and ticket price range.
- Ticket bookings with seat availability checks, transaction-safe seat updates, and a saved ticket price and total for each booking.
- A personal bookings page and owner-only cancellation before an event starts. Cancellation returns seats once.
- Admin-only event creation, editing, deletion, and seat inventory changes. Public registration cannot create an admin account.
- Responsive pages at `/login`, `/register`, `/events`, `/bookings`, and `/admin`. The admin route and navigation link are restricted to admins. JWTs are kept in `sessionStorage`; a `401` signs the user out.
- A soft delete for events: deleted events disappear from admin and user event listings and cannot be booked, while the event and booking history remain available to existing booking records.

## Requirements

- Node.js 20 or newer and npm
- Docker with Docker Compose, or PostgreSQL 15+

## Environment variables

Copy `.env.example` to `.env` and replace the local secrets as needed. The API and admin utility load the repository root `.env` file.

| Variable | Purpose | Local default/example |
| --- | --- | --- |
| `DATABASE_URL` | Prisma PostgreSQL connection | `postgresql://postgres:postgres@localhost:5433/event_booking?schema=public` when using the Compose database from the host |
| `API_PORT` | API listening port | `3000` |
| `VITE_API_URL` | API base URL compiled into the frontend | `http://localhost:3000` |
| `JWT_SECRET` | Secret used to sign JWTs; use at least 32 random bytes | Set a private random value in `.env` |
| `JWT_EXPIRES_IN_SECONDS` | JWT lifetime | `3600` |
| `ADMIN_NAME` | Name for the explicit local admin account | `Local Admin` |
| `ADMIN_EMAIL` | Email for the explicit local admin account | `admin@local.example` |
| `ADMIN_PASSWORD` | Admin password, 16+ characters and at most 72 UTF-8 bytes | Set a private local value |

Inside Compose, the API and seed service use `postgres:5432`; the host can reach PostgreSQL at `localhost:5433`. The Compose web build uses `http://localhost:3000` for `VITE_API_URL`.

## Local development

From the repository root:

```sh
npm install
cp .env.example .env
docker compose up -d postgres
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

The API is available at `http://localhost:3000` and the frontend at `http://localhost:5173`. If you use a separately installed PostgreSQL server, update `DATABASE_URL` in `.env` and create the `event_booking` database first. `npm run db:seed` creates the local demo records and can be rerun safely.

To create a local admin, set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `.env`, then run:

```sh
npm run admin:create
```

This command hashes the password and creates an `ADMIN` only if that email is unused. It will not overwrite an existing user or promote an existing account. Public registration remains `USER` only.

## Run all services with Docker Compose

```sh
docker compose up --build
```

Compose starts PostgreSQL and waits for its health check. A one-time seed service applies the Prisma schema and inserts 12 upcoming events, 3 demo user accounts, and 9 confirmed bookings (3 per user). The API starts after seeding completes, and the frontend starts after the API health check succeeds.

- Frontend: `http://localhost:5173`
- API: `http://localhost:3000`
- Health check: `http://localhost:3000/api/health`
- PostgreSQL from the host: `localhost:5433`

Demo user logins (local data only):

| User | Email | Password |
| --- | --- | --- |
| Ava Chen | `ava@demo.example` | `GatherDemo2026!` |
| Noah Martin | `noah@demo.example` | `GatherDemo2026!` |
| Maya Patel | `maya@demo.example` | `GatherDemo2026!` |

Each demo user has three upcoming confirmed bookings. Use the Bookings link after signing in to view them. The Compose seed does not create an admin account; configure the admin environment variables in `.env` and run `npm run admin:create` from the host while the Compose database is running.

The named `postgres_data` volume preserves data between runs. Use `docker compose down -v` only when you want to erase the local database and start over. To run the idempotent seed again without rebuilding, use `docker compose run --rm seed`.

## Useful commands

```sh
npm test                 # API unit tests
npm run build            # Build API and frontend
npm run lint             # Type-check both workspaces
npm run db:generate      # Regenerate the Prisma client
npm run db:push          # Apply the Prisma schema to the configured database
npm run db:seed          # Create local demo events, users, and bookings
npm run db:migrate       # Create/apply a development migration
npm run admin:create     # Create an explicitly configured local admin
```

The API unit tests mock Prisma so they can run without PostgreSQL. `GET /api/health` checks the live database connection and returns `200` when connected or `503` when unavailable.

## Project layout

```text
apps/
  api/       Express API, Prisma access, seed script, and Vitest tests
  web/       React SPA built with Vite and Tailwind CSS
prisma/      PostgreSQL schema
prompts/     AI conversation history for this assessment
```

## Assessment submission notes

The assessment brief asks for screenshots, test results, and a complete AI conversation history under `prompts/`. Keep the screenshots and test report as separate submission artifacts and ensure `prompts/` contains exported history for every AI session used to complete the submission.

## My AI usage

OpenAI ChatGPT (Codex) assisted with the project structure, endpoint implementation, frontend flows, Docker setup, demo seed data, and documentation. AI assistance reduced repetitive scaffolding and wiring; implementation decisions and generated changes were reviewed against the assessment requirements, with API behavior covered by focused unit tests. The full, unedited conversation history should be included under `prompts/` as requested by the assessment.
