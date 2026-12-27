# Spendify

**Track Smart. Spend Better.** — A student-focused personal finance manager built with React, TypeScript, Tailwind CSS, Node.js, Express, Drizzle ORM, Better Auth, and Neon PostgreSQL.

## Features

- **Authentication & Role-Based Security**: Email/password registration and login, optional Google OAuth, DB-backed sessions via Better Auth, user-scoped SQL queries, `student` and `admin` roles with backend RBAC enforcement (`401` / `403`), Helmet security headers, rate limiting, and Zod validation.
- **Transactions & Categories**: Add, edit, and delete income and expense entries; search by keyword; filter by type, category, currency, or date range; view accurate filtered totals per currency; export filtered views to CSV; create, rename, and delete custom student categories (protected when linked to active budgets or transactions).
- **Monthly Budgets & Alerts**: Set overall or category-specific monthly budgets, copy previous month's budgets, monitor progress bars and remaining balances, and receive automatic threshold (80% warning) and over-budget alerts.
- **Savings Goals & Analytics**: Create, edit, and delete target savings goals with milestone notifications, record contributions atomically, and inspect monthly income vs. expenses, category breakdown, and budget performance charts.
- **Borrow & Lend Tracker**: Record money borrowed from or lent to friends with optional due dates, track partial and full repayments, receive due-soon and overdue reminders, and keep IOUs strictly separate from monthly income and expenses.
- **Protected Admin Portal (`/admin`)**: Accessible only to server-verified `admin` accounts promoted via controlled CLI setup (`npm run admin:promote --workspace=@spendify/server -- --email=...`); exposes system health and aggregate usage counts without private financial transactions or passwords.
- **Multi-Currency Support**: Supports `INR`, `USD`, `EUR`, `GBP`, `AED`, `CAD`, and `JPY` with `Intl.NumberFormat`, exact integer minor-unit math, preserved historical record currencies, and separate per-currency totals when live exchange rates are unavailable.
- **Dual Themes (Aurora Moonlight × Sunrise & Sunset)**: Switch between Midnight Aurora dark mode (with shooting stars and reduced-motion support) and Sunrise & Sunset light mode, with responsive desktop navigation and mobile bottom bar.

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite (route-split chunks), Tailwind CSS v4, TanStack Query, React Router, Recharts, Lucide Icons
- **Backend**: Node.js, Express, TypeScript, Better Auth, Drizzle ORM, `pg` (`node-postgres`), Helmet, CORS, Express Rate Limit, Zod
- **Database**: Neon PostgreSQL (Free Tier — pooled `DATABASE_URL` for runtime queries, direct `DATABASE_URL_UNPOOLED` for migrations)
- **Testing**: Vitest, Supertest, Testing Library

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon pooled (`-pooler`) PostgreSQL connection string for runtime queries |
| `DATABASE_URL_UNPOOLED` | Migrations | Neon direct PostgreSQL connection string for `drizzle-kit` migrations |
| `BETTER_AUTH_SECRET` | Yes | 32+ character random secret for signing sessions |
| `BETTER_AUTH_URL` | Prod/Dev | Public API base URL (e.g. `https://spendify.vercel.app` in production or `http://localhost:4000` locally) |
| `CLIENT_ORIGIN` | Prod/Dev | Allowed frontend origin for CORS & trusted origins (e.g. `https://spendify.vercel.app` or `http://localhost:5173`) |
| `PORT` | No | Express server port (defaults to `4000`) |
| `NODE_ENV` | No | `development`, `test`, or `production` |
| `GOOGLE_CLIENT_ID` | Optional | Google Cloud OAuth 2.0 client ID |
| `GOOGLE_CLIENT_SECRET` | Optional | Google Cloud OAuth 2.0 client secret |
| `VITE_API_URL` | Optional | Frontend API origin override (leave blank when using Vite proxy or single-service hosting) |

## Local Setup & Demo Walkthrough

1. Copy `.env.example` to `.env.local` (or run `neon env pull` if linked with the Neon CLI). Never commit `.env` or `.env.local`.
2. Set `BETTER_AUTH_SECRET` (32+ characters) and optional Google OAuth credentials.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Apply database migrations and seed default student categories:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
5. Start development servers (Express API on `:4000`, Vite frontend on `:5173`):
   ```bash
   npm run dev
   ```
6. **Quick Demo Flow**:
   - Register a new student account on `/register`.
   - Open **Transactions** to log an allowance (`Income`) and hostel/mess expenses (`Expense`) in `INR` or `USD`, test search/filters, and try **Export CSV**.
   - Open **Budgets** to create a monthly category budget, view spent/remaining progress, and test **Copy YYYY-MM** for the next month.
   - Open **Settings** to switch your preferred display currency (for example `INR`, `USD`, or `JPY`) and set your daily spending guardrail.

## Core API Endpoints

- `GET /api/health` — Database and service health check
- `GET /api/config/auth` & `/api/auth/*` — Better Auth session, email/password, and Google OAuth handlers
- `GET / PATCH /api/users/me` — Authenticated student profile, currency, limits, and notification preferences
- `GET / POST / PATCH / DELETE /api/categories` — Default and user-owned categories
- `GET / POST / PATCH / DELETE /api/transactions` — Paginated, filtered transactions ledger
- `GET / POST / PATCH / DELETE /api/budgets` & `POST /api/budgets/copy` — Monthly budgets, spent/remaining calculation, and month cloning
- `GET / POST / PATCH / DELETE /api/goals` & `POST /api/goals/:id/contribute` — Savings goals and atomic goal contributions
- `GET / POST / PATCH / DELETE /api/borrow-lend` & `POST /api/borrow-lend/:id/repay` — Borrow & Lend ledger, repayments, and due reminders
- `GET /api/admin/overview` & `PATCH /api/admin/users/:id/role` — Protected admin portal (requires `role === "admin"`)
- `GET /api/dashboard/overview` — Multi-currency summary, 6-month trend, category breakdown, primary goal, and active budgets
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all` — Persistent budget & system notifications

## Vercel-Only Production Deployment (Hobby / Free Tier)

Spendify runs on a single Vercel project using [vercel.json](./vercel.json):
- **Frontend**: Static Vite React bundle (`client/dist`) served via Vercel CDN with SPA fallback (`/(.*) -> /index.html`).
- **Backend**: Single Vercel Node.js Function ([api/index.mjs](./api/index.mjs)) hosting the Express app and Better Auth (`/api/(.*) -> /api`) in region `sin1` (Singapore, closest to Neon `ap-southeast-1`).
- **Database**: Existing Neon PostgreSQL Free Tier (`DATABASE_URL` pooled for runtime queries).

1. Push the latest `main` branch to GitHub.
2. In Vercel (`https://vercel.com/new`), import `Harshit-638/Spendify`:
   - **Root Directory**: `.` (project root)
   - **Framework Preset**: `Vite` (configured in `vercel.json`)
   - **Build Command**: `npm run build`
   - **Output Directory**: `client/dist`
3. Add Vercel Environment Variables (Server-side only — never prefix secrets with `VITE_`):
   - `NODE_ENV=production`
   - `DATABASE_URL=<Neon pooled -pooler URL>`
   - `DATABASE_URL_UNPOOLED=<Neon direct URL>`
   - `BETTER_AUTH_SECRET=<32+ char secret>`
   - `BETTER_AUTH_URL=https://spendify.vercel.app`
   - `CLIENT_ORIGIN=https://spendify.vercel.app`
   - *(Optional Google OAuth)* `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (Authorized redirect URI: `https://spendify.vercel.app/api/auth/callback/google`)
   - Leave `VITE_API_URL` unset so all API calls stay same-origin (`/api/*`).
4. Ensure migrations (`npm run db:migrate`) and seeded student categories (`npm run db:seed`) have been run against Neon.
5. After verifying the live deployment at `https://spendify.vercel.app`, obsolete Render configuration (`render.yaml`) can be deleted if no longer needed.

## Scripts

- `npm run dev` — Run Express API and Vite frontend concurrently
- `npm run build` — Build `shared`, `server`, and `client` for production
- `npm start` — Run the production Express server (`server/dist/index.js`)
- `npm run typecheck` — Run TypeScript type checks across all workspaces
- `npm run lint` — Run ESLint across the monorepo
- `npm run test` — Run Neon integration tests (`server`) and component/unit tests (`client`)
- `npm run db:generate` — Generate Drizzle SQL migrations
- `npm run db:migrate` — Apply Drizzle migrations using `DATABASE_URL_UNPOOLED`
- `npm run db:seed` — Seed default student categories
- `npm run admin:promote --workspace=@spendify/server -- --email=<email>` — Controlled one-time admin promotion script
