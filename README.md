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

The health test uses a mocked Prisma query so it can run without a local database. The Prisma schema includes users, events, and bookings as the starting point for the assessment's authentication, event management, and ticket rules.

## Project layout

```text
apps/
  api/       Express API and Vitest tests
  web/       React SPA built with Vite and Tailwind CSS
prisma/      PostgreSQL schema
prompts/     AI conversation history for this assessment
```

## My AI Usage

OpenAI ChatGPT (Codex) was used to review the assessment brief and create the initial project structure, Prisma models, health endpoint, and health tests. The test was written first and run before the endpoint implementation. AI assistance helped establish the tooling and a runnable starting point; the generated code should be reviewed and extended as the booking rules and user experience are implemented. The current phase does not implement authentication, event CRUD, booking flows, or cancellation.

The assessment asks for the full AI conversation history under `prompts/`. The current session transcript is saved there; add the exported history for any later AI sessions before submission.
