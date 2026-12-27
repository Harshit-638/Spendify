# Spendify

**Track Smart. Spend Better.** — A student-focused personal finance manager built with React, TypeScript, Tailwind CSS, Express, Drizzle ORM, Better Auth, and Neon PostgreSQL.

## Architecture (Phase 1)

- `shared/` (`@spendify/shared`): Shared Zod validation schemas, TypeScript domain types, and integer minor-unit currency formatters.
- `server/` (`@spendify/server`): Node.js + Express REST API, Better Auth (email/password + Google OAuth), Drizzle ORM with Neon pooled runtime connections (`DATABASE_URL`) and unpooled direct migrations (`DATABASE_URL_UNPOOLED`).
- `client/` (`@spendify/client`): React 19 + Vite + Tailwind CSS v4 frontend implementing the Spendify Moonlight theme, authentication flows, responsive desktop top navigation + mobile bottom navigation, and live PostgreSQL dashboard shell.

## Database Schema

Normalized PostgreSQL tables (all financial rows scoped by `user_id` with foreign keys, check constraints, and indexes):

- **Authentication**: `user`, `session`, `account`, `verification`, `user_preferences`
- **Finance Modules**: `categories`, `transactions`, `budgets`, `savings_goals`, `goal_contributions`, `borrow_lend`, `repayments`, `subscriptions`, `notifications`

## Setup

1. Copy `.env.example` to `.env.local` (or pull Neon env vars with `neon env pull`). Never commit `.env` or `.env.local`.
2. Fill in `BETTER_AUTH_SECRET` (32+ chars) and optional Google OAuth variables (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`).
3. Install dependencies:
   ```bash
   npm install
   ```
4. Apply database migrations and seed default student categories:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
5. Start development servers (API on `:4000`, Web on `:5173`):
   ```bash
   npm run dev
   ```

## Scripts

- `npm run build` — Build `shared`, `server`, and `client`
- `npm run typecheck` — Run TypeScript type checks across all workspaces
- `npm run lint` — Run ESLint across the monorepo
- `npm run test` — Run server integration tests (against Neon) and client unit tests
- `npm run db:generate` — Generate Drizzle SQL migrations
- `npm run db:migrate` — Apply migrations using `DATABASE_URL_UNPOOLED`
- `npm run db:seed` — Seed default student income/expense categories
