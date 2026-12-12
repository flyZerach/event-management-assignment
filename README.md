# Event Ticket Booking System

A fresh full-stack foundation for the Event Ticket Booking System assessment. The repository is an npm-workspaces monorepo with a TypeScript/Express API, a React/Vite/TypeScript frontend, and PostgreSQL data models managed with Prisma.

## Requirements

- Node.js 20 or newer and npm
- Docker with Docker Compose, or a PostgreSQL 15+ instance

## Run locally

From the repository root:

```sh
npm install
cp .env.example .env
docker compose up -d postgres
npm run db:generate
npm run db:migrate
npm run dev
```

The API runs at `http://localhost:3000` and the frontend at `http://localhost:5173`. `GET /api/health` checks PostgreSQL and returns `200` when the database is reachable, or `503` when it is not. Set `DATABASE_URL` and `API_PORT` in `.env` to use a different database or port. The Vite app reads `VITE_API_URL` for its API link.

## Run all services with Docker Compose

```sh
docker compose up --build
```

Compose starts PostgreSQL, waits for it to become healthy, builds and starts the API, then builds and starts the frontend after the API health check succeeds. The API runs `prisma db push` on startup so the initial schema is ready automatically. Open `http://localhost:5173`; the API is available at `http://localhost:3000`, and PostgreSQL is exposed on host port `5433`. Stop the services with `Ctrl+C` (or `docker compose down`).

## Useful commands

```sh
npm test                 # API tests
npm run build             # Build API and frontend
npm run lint              # Type-check both workspaces
npm run db:generate       # Regenerate the Prisma client
npm run db:migrate        # Create/apply a local development migration
```

The health and authentication tests use mocked Prisma methods so they can run without a local database. Set `JWT_SECRET` to a random value of at least 32 bytes and `JWT_EXPIRES_IN_SECONDS` to a positive integer in `.env`. Compose supplies a local development secret automatically; replace it before deployment.

The API includes public user registration and login. Registration always assigns the `USER` role, stores a bcrypt password hash, and returns a signed JWT with an expiry. The bearer-token middleware validates HS256 tokens and attaches the user ID and role to the request. Authenticated users can list upcoming events, search by name, venue, category, date range, and price range, book tickets, view their own bookings, and cancel their bookings before the event starts. Booking and cancellation update seat counts transactionally with conditional writes; each booking stores its ticket price and total at booking time. Admins can create, update, delete, and add seats to events.

To create the local admin account, set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the untracked `.env` file, then run:

```sh
npm run admin:create
```

The password must be at least 16 characters and no more than 72 UTF-8 bytes. The command hashes it, creates an `ADMIN` account only when that email is unused, and refuses to promote or overwrite an existing account. User-facing event and booking pages remain to be implemented.

## Project layout

```text
apps/
  api/       Express API and Vitest tests
  web/       React SPA built with Vite and Tailwind CSS
prisma/      PostgreSQL schema
prompts/     AI conversation history for this assessment
```

## My AI Usage

OpenAI ChatGPT (Codex) was used to review the assessment brief and create the project structure, Prisma models, health endpoint, and authentication tests and implementation. Tests were written and run before the related endpoint implementations. AI assistance helped establish the tooling and accelerate the initial API foundation; generated code should continue to be reviewed as the booking rules and user experience are implemented.

The assessment asks for the full AI conversation history under `prompts/`. The current session transcript is saved there; add the exported history for any later AI sessions before submission.
