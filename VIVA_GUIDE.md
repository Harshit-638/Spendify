# Spendify — College Viva & Technical Reference Guide

## 1. Complete Project Architecture

Spendify uses a clean three-workspace TypeScript monorepo (`shared`, `server`, `client`):

```text
React Frontend (client/src)
  ↓  fetch() with HttpOnly session cookie (/api/*)
Express API + Security Middleware (server/src/app.ts)
  ↓  Zod validation + Better Auth session + RBAC role checks
Drizzle ORM (server/src/db/schema/*)
  ↓  Parameterized SQL over pooled pg connection
Neon PostgreSQL (14 normalized tables)
```

- **`shared/`**: Single source of truth for Zod validation schemas (`schemas.ts`), TypeScript interfaces (`types.ts`), and minor-unit currency utilities (`currency.ts`).
- **`server/`**: Express REST API, Better Auth session & OAuth handler (`config/auth.ts`), PostgreSQL connection pool (`config/db.ts`), RBAC middleware (`middleware/auth.ts`), and modular route handlers (`modules/*`).
- **`client/`**: React 19 + Vite SPA styled with Tailwind CSS and custom CSS theme tokens (`moonlight.css`), TanStack Query for API caching/invalidation, React Router for protected routes, and Recharts for financial visualizations.

---

## 2. Database Tables & Relationships

- **Auth tables** (`server/src/db/schema/auth.ts`):
  - `user` (id PK, name, email unique, email_verified, image, `role` CHECK `'student' | 'admin'`)
  - `session` (FK `user_id -> user.id` CASCADE DELETE, unique token, `expires_at`)
  - `account` (FK `user_id -> user.id` CASCADE DELETE, hashed password or OAuth tokens)
  - `verification` (temporary email/OAuth verification tokens)
- **Finance tables** (`server/src/db/schema/finance.ts`):
  - `user_preferences` (PK/FK `user_id -> user.id`, preferred `currency_code`, `monthly_budget_limit_minor`, `daily_limit_minor`, `university_name`, notification flags)
  - `categories` (`user_id` nullable for seeded system categories, `type` `'income' | 'expense'`, case-insensitive unique `(COALESCE(user_id,'__system__'), type, LOWER(name))`)
  - `transactions` (FK `user_id`, FK `category_id -> categories.id`, `currency_code`, positive integer `amount_minor`, `type`, `payment_method`, `occurred_on`)
  - `budgets` (FK `user_id`, nullable FK `category_id`, `month`, `currency_code`, positive `limit_minor`, `alert_threshold_pct` 10–100)
  - `savings_goals` & `goal_contributions` (target & saved minor units, goal status `'active' | 'completed' | 'archived'`)
  - `borrow_lend` & `repayments` (`direction` `'lent' | 'borrowed'`, `principal_minor`, `remaining_minor`, `due_on`, `status` `'open' | 'partial' | 'settled'`)
  - `subscriptions` (schema ready for future recurring tracking)
  - `notifications` (`type`, `dedupe_key` unique per user to prevent duplicate alerts, `is_read`)

---

## 3. Important Frontend Files

- `client/src/App.tsx`: Declares public (`/login`, `/register`), protected student (`/dashboard`, `/transactions`, `/budgets`, `/goals`, `/borrow-lend`, `/analytics`, `/settings`), and admin-guarded (`/admin`) routes using lazy-loaded chunks.
- `client/src/components/layout/AppShell.tsx`: Top desktop navigation bar, notifications bell popover, Aurora Moonlight / Sunrise & Sunset theme toggle, profile menu (with conditional Admin link), and 4-item mobile bottom navigation.
- `client/src/components/auth/ProtectedRoute.tsx` & `AdminRoute.tsx`: Client-side route guards checking Better Auth session and server-backed `profile.role`.
- `client/src/lib/api.ts`: Centralized `fetch` wrapper with `credentials: "include"` and structured `ApiError`.
- `client/src/lib/theme.tsx`: Manages `dark`, `light`, and `system` preference persistence via `localStorage` and `data-theme` attribute.
- `client/src/pages/*`: `DashboardPage.tsx`, `TransactionsPage.tsx`, `BudgetsPage.tsx`, `GoalsPage.tsx`, `BorrowLendPage.tsx`, `AnalyticsPage.tsx`, `SettingsPage.tsx`, `AdminPage.tsx`, `AuthPage.tsx`.

---

## 4. Important Backend Files

- `server/src/app.ts`: Express setup, Helmet CSP, CORS, rate limiters, Better Auth wildcard mount (mounted before `express.json()`), `/api/health`, feature routers, and production SPA fallback.
- `server/src/config/env.ts` & `db.ts`: Environment validation with Zod and `node-postgres` pool connected to Neon.
- `server/src/config/auth.ts`: Better Auth config (`emailAndPassword`, optional Google OAuth, 7-day DB sessions, `role` field with `input: false`, and user-creation hook initializing `user_preferences` and welcome notification).
- `server/src/middleware/auth.ts`: `requireAuth` (401 when unauthenticated, loads real `role` from `user` table) and `requireAdmin` (403 when `role !== "admin"`).
- `server/src/modules/*`: Feature modules (`users`, `admin`, `categories`, `transactions`, `budgets`, `goals`, `borrowLend`, `dashboard`, `notifications`).

---

## 5. Authentication & Admin Security Explanation

- **Authentication**: Handled by Better Auth (`toNodeHandler(auth)` mounted on `/api/auth/*`). Passwords are never stored in plaintext (Better Auth hashes them in the `account` table). Successful login sets an HttpOnly session cookie validated against PostgreSQL `session` rows (`cookieCache.enabled: false` ensures logout/revocation takes effect immediately).
- **Admin RBAC**:
  1. New registrations always receive `role = "student"` (`input: false` in Better Auth rejects client-supplied roles).
  2. `PATCH /api/users/me` uses `updateUserProfileSchema`, which never accepts `role`.
  3. `requireAuth` reads `user.role` directly from PostgreSQL on every request; `requireAdmin` blocks unauthenticated requests with **HTTP 401** and authenticated students with **HTTP 403**.
  4. Initial admin promotion happens exclusively server-side via `npm run admin:promote --workspace=@spendify/server -- --email=<email>`.
  5. Admin Overview exposes aggregate counts and non-financial account metadata—never student passwords or private transactions.

---

## 6. Key Financial Calculations & Flows

- **Transactions**: Stored as positive integer minor units (e.g., paise/cents for 2-decimal currencies, whole yen for JPY) with ISO `currency_code`. `GET /api/transactions` aggregates `summaryByCurrency` (`totalIncomeMinor`, `totalExpenseMinor`, `netMinor`, `count`) across all rows matching the active filters.
- **Dashboard Summary**: `getDashboardOverview` aggregates `monthlyIncomeMinor`, `monthlyExpenseMinor`, `netBalanceMinor = income - expense`, `todaySpentMinor`, 6-month trend buckets, category shares, primary goal, and active budgets separately per currency. Borrow & Lend amounts (`totalLentOpenMinor`, `totalBorrowedOpenMinor`) are tracked separately so loans/repayments never inflate monthly income or expenses.
- **Budgets**: `listBudgetsForMonth` computes `spentMinor` from `expense` transactions within `[YYYY-MM-01, nextMonth-01)` matching the budget's exact `currencyCode` (and `categoryId` if category-scoped, or all categories for that currency if overall). `percentage = Math.round((spentMinor / limitMinor) * 100)`, triggering `warning` at `alertThresholdPct` (default 80%) and `exceeded` at 100% via deduplicated `notifications`.
- **Savings Goals & Borrow/Lend**: Goal contributions and loan repayments run inside `db.transaction(...)` so inserting the history row (`goal_contributions` / `repayments`) and updating the parent balance/status happen atomically.
- **Theme Switching**: `theme-init.js` applies `[data-theme]` synchronously before React mounts to prevent flash of wrong theme; `ThemeProvider` updates `localStorage("spendify-theme")` and CSS variables in `moonlight.css` drive both **Aurora Moonlight** (dark) and **Sunrise & Sunset** (light).
- **API Request & Error Flow**: Frontend `spendifyApi` -> `requireAuth` -> `validateBody`/`validateQuery`/`validateUuidParam` (returns `400 VALIDATION_ERROR`) -> Drizzle ORM parameterized SQL -> JSON response or centralized `errorHandler` (`server/src/middleware/errorHandler.ts` hiding stack traces/secrets).

---

## 7. 50 Viva Questions & Simple Answers

1. **What is Spendify?** A full-stack student personal finance manager ("Track Smart. Spend Better.") for tracking income, expenses, budgets, savings goals, and borrow/lend balances.
2. **Why did you choose a monorepo with `shared`?** To share TypeScript types, Zod schemas, and currency math between React and Express so client and server validation never drift.
3. **Why use PostgreSQL instead of NoSQL?** Financial records have strict relationships (users, categories, budgets, repayments) and need ACID transactions and CHECK constraints.
4. **Why Neon PostgreSQL?** Neon provides serverless PostgreSQL with branching and a pooled connection URL (`DATABASE_URL`) for runtime queries plus an unpooled URL (`DATABASE_URL_UNPOOLED`) for migrations.
5. **What is Drizzle ORM?** A lightweight TypeScript ORM that generates SQL migrations and runs type-safe parameterized queries without hiding SQL semantics.
6. **Why store amounts as `amountMinor` integers instead of floats?** Floating-point arithmetic causes rounding bugs like `0.1 + 0.2 = 0.30000000000000004`; integer minor units (e.g., paise/cents) guarantee exact sums.
7. **How does Spendify handle zero-decimal currencies like JPY?** `CURRENCY_META` stores `decimals` and `minorFactor` (`1` for JPY, `100` for INR/USD), and `Intl.NumberFormat` renders exact symbols and decimals.
8. **Why does Spendify refuse to silently add INR and USD?** Without a configured live FX rate, combining currencies produces meaningless totals; Spendify displays separate per-currency buckets instead.
9. **How is user data isolated?** Every financial query includes `WHERE user_id = req.authUser.id` using the authenticated user ID from the server session—never from the request body.
10. **How do passwords stay secure?** Better Auth hashes passwords before inserting into the `account` table; passwords are never stored in plaintext or returned in API responses.
11. **What is an HttpOnly cookie and why use it?** A cookie inaccessible to browser JavaScript (`document.cookie`), protecting session tokens against XSS theft.
12. **Why is `cookieCache.enabled` set to `false` in Better Auth?** So session validation always checks PostgreSQL and revoking/logging out invalidates the session immediately.
13. **How do you prevent unauthenticated API access?** `requireAuth` middleware validates the session cookie and returns HTTP `401 UNAUTHORIZED` if missing or invalid.
14. **How is the Admin Portal protected against students?** `requireAdmin` verifies `user.role === "admin"` directly from PostgreSQL and returns HTTP `403 FORBIDDEN` for student accounts.
15. **Can a user register as an admin via API tampering?** No. `role` is configured with `input: false` in Better Auth and defaults to `"student"` in the database.
16. **How is the first admin account created safely?** Via a controlled server-side CLI script (`server/src/db/promote-admin.ts`), without hardcoded admin passwords or public admin signup routes.
17. **What does Helmet do in `app.ts`?** Sets HTTP security headers including Content Security Policy (`CSP`), `X-Content-Type-Options`, and frame protections.
18. **Why does `app.all("/api/auth/*", toNodeHandler(auth))` appear before `express.json()`?** Better Auth needs direct access to the raw incoming request stream to parse auth payloads and headers properly.
19. **What is Zod validation doing?** `validateBody` and `validateQuery` parse and sanitize request data at the API boundary, returning clean `400 VALIDATION_ERROR` messages before touching the DB.
20. **How do you prevent SQL injection?** Every Drizzle query uses bound parameters (`eq`, `and`, `ilike`, tagged `sql` placeholders) instead of string concatenation.
21. **Why use `onDelete: "cascade"` on user foreign keys?** Deleting a user cleanly removes their sessions, preferences, transactions, budgets, goals, and borrow/lend rows without orphan records.
22. **Why did you protect custom category deletion?** To preserve referential integrity: `DELETE /api/categories/:id` returns `409 CONFLICT` if the category is used by active budgets or existing transactions.
23. **How do budget progress bars avoid mixing currencies?** `listBudgetsForMonth` sums expenses grouped by `(categoryId, currencyCode)` and only matches expenses in the budget's own currency.
24. **How are 80% and 100% budget alerts prevented from spamming duplicates?** Each alert inserts into `notifications` with a deterministic `dedupe_key` (`budget:<id>:<month>:<status>`) and `.onConflictDoNothing()`.
25. **Why does `goals/:id/contribute` use `db.transaction`?** So recording the `goal_contributions` row and updating `savings_goals.current_minor` either both succeed or both roll back together.
26. **Why are Borrow & Lend totals separated from Monthly Income and Expenses?** Lending money or receiving a repayment is a debt transfer, not real income or consumption spending.
27. **How do over-repayments get blocked?** Inside `db.transaction`, `repayBorrowLend` checks `input.amountMinor <= existing.remainingMinor` and rejects excess repayments with HTTP `400`.
28. **How are Borrow & Lend due-date reminders generated?** Evaluating open records checks `due_on < today` (`debt_overdue`) or within 3 days (`debt_due_soon`), respecting `notifyDebtReminders` and `dedupe_key`.
29. **What is TanStack Query used for?** Caching API responses, tracking loading/error states, and automatically refreshing dependent views (`invalidateQueries`) after mutations.
30. **Why lazy-load page components in `App.tsx`?** Route-level `React.lazy` splits heavy chart pages (`Analytics`, `Dashboard`) into smaller JS chunks so initial load stays fast.
31. **How does theme switching persist without flickering?** `theme-init.js` runs early in `index.html`, reading `localStorage` and setting `data-theme="dark" | "light"` before CSS paints.
32. **How does Spendify respect accessibility?** Semantic landmarks, skip-to-content link, `aria-label`/`aria-live`/`aria-pressed` attributes, keyboard `Escape` modal dismissal, visible focus rings, and `prefers-reduced-motion`.
33. **How does CSV export protect against spreadsheet formula injection?** `escapeCsvCell` in `csv.ts` prefixes cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'`.
34. **What does `/api/health` return?** Queries PostgreSQL (`SELECT 1`) and returns HTTP `200` (`database: "connected"`) or `503` if the database is unreachable.
35. **How does single-service deployment on Render work?** `NODE_ENV=production` makes Express serve `/api/*` and fallback static files from `client/dist/index.html` on the same port.
36. **Why are `total` and `summaryByCurrency` both returned by `GET /api/transactions`?** So pagination shows accurate total counts and per-currency Income/Expense/Net sums across all filtered rows, not just the current page.
37. **How are invalid date ranges handled?** Both client (`TransactionsPage`) and server (`transactionListQuerySchema.refine`) reject `from > to` with a clear message.
38. **What happens if `GOOGLE_CLIENT_ID` is missing?** `/api/config/auth` reports `googleEnabled: false`, so the login UI cleanly disables Google sign-in while Email/Password stays fully functional.
39. **Why keep `trust proxy` set to `1` in Express?** Behind Render's reverse proxy, Express needs `trust proxy` so `req.ip` (rate limiting) and secure cookies (`X-Forwarded-Proto`) work properly.
40. **What rate limits protect Spendify?** `authRateLimiter` restricts brute-force auth attempts and `apiRateLimiter` throttles excessive API requests on `/api/*`.
41. **Why use `validateUuidParam`?** Rejects malformed UUIDs cleanly with HTTP `400` before querying PostgreSQL, avoiding database cast exceptions.
42. **What privacy rule governs the Admin Portal?** Admins view system health, counts, and user account roles—never student transaction titles, amounts, or password hashes.
43. **Why cannot an admin demote themselves?** `PATCH /api/admin/users/:id/role` blocks `targetUserId === req.authUser.id` when `role !== "admin"` so the platform cannot accidentally lose all admins.
44. **What is the difference between pooled and direct Neon URLs?** Pooled (`-pooler`) routes queries efficiently through PgBouncer; direct (`DATABASE_URL_UNPOOLED`) supports schema locking for `drizzle-kit` migrations.
45. **How does `copyBudgets` handle duplicate budgets in the target month?** Uses `.onConflictDoNothing()` on the unique `(user_id, month, category_id)` index and reports how many new budgets were copied.
46. **How is daily spending limit tracked?** Today's expense total (`occurredOn = todayIso`) is summed per currency in `dashboard.service.ts` and compared against `user_preferences.dailyLimitMinor`.
47. **What happens on `GET /` during development vs production?** In dev it returns a clean JSON health summary (`App: Spendify, status: running`); in production it serves the React `index.html`.
48. **How are Recharts tooltips styled for both themes?** Tooltips bind to CSS custom properties (`--chart-tooltip-bg`, `--chart-tooltip-border`, `--text-primary`) defined in `moonlight.css`.
49. **Why test against Neon directly in Vitest integration tests?** Real PostgreSQL constraints (`CHECK`, `UNIQUE`, foreign keys, `DATE_TRUNC`) catch bugs that in-memory mocks would miss.
50. **How do integration tests clean up after themselves?** `afterAll` deletes only the randomized temporary test users (`@example.com`), cascading cleanly without touching real user data.

---

## 8. 10 Practical Coding Questions

1. **Write a currency formatter avoiding floating-point bugs.** -> Show `parseMajorToMinor` & `formatMoneyMinor` in `shared/src/currency.ts` using regex digit splitting and integer math.
2. **How do you block IDOR (Insecure Direct Object Reference) in Express?** -> Show `and(eq(transactions.id, txId), eq(transactions.userId, userId))` in `transactions.routes.ts`.
3. **Implement role-based middleware that returns 401 vs 403.** -> Show `requireAuth` (reads DB `user.role`, 401 on missing session) and `requireAdmin` (403 on `role !== "admin"`) in `server/src/middleware/auth.ts`.
4. **Prevent double budget notifications when expenses update.** -> Show deterministic `dedupeKey` + `.onConflictDoNothing()` in `budgets.service.ts`.
5. **Perform an atomic repayment update without race conditions.** -> Show `db.transaction(async (tx) => ...)` in `server/src/modules/borrowLend/borrowLend.routes.ts`.
6. **Prevent duplicate system/custom categories case-insensitively.** -> Show `uniqueIndex` on `LOWER(name)` + `409 CONFLICT` handler in `categories.routes.ts`.
7. **Sync React Query cache after deleting a transaction.** -> Show `deleteTxMutation` invalidating `["transactions"]` and `["dashboard-overview"]`.
8. **Prevent CSV formula injection on export.** -> Show `escapeCsvCell` in `client/src/lib/csv.ts`.
9. **Validate `from <= to` in Zod and React.** -> Show `transactionListQuerySchema` in `shared/src/schemas.ts` and `dateRangeInvalid` in `TransactionsPage.tsx`.
10. **Switch themes globally without flash of light mode.** -> Show `theme-init.js` + `ThemeProvider` setting `data-theme` on `<html>`.

---

## 9. 5-Minute Project Demonstration Script

- **0:00–0:45 (Problem & Login)**: Introduce Spendify ("Track Smart. Spend Better.") for college students. Show `/login` in Aurora Moonlight dark mode, mention Email/Password + optional Google OAuth powered by Better Auth + Neon PostgreSQL, and sign in as a student.
- **0:45–1:45 (Dashboard Financial Clarity)**: Highlight the 4 prominent cards (**Total Balance**, **Total Earned** in emerald, **Total Spent** in coral, **Remaining Budget** with % & threshold alert), 6-month **Spending Overview** chart, **Category Breakdown**, **Recent Transactions**, and **Savings Goals**. Toggle **Dark (Aurora Moonlight) ↔ Light (Sunrise & Sunset)** in the header.
- **1:45–2:45 (Transactions & Multi-Currency)**: Add an allowance (`Income`) and mess bill (`Expense`), filter by keyword/date range, point out the server-computed **Total Income / Expenses / Net / Count** strip keeping currencies separate (`INR` vs `USD`), and create a custom category.
- **2:45–3:30 (Budgets & Notifications)**: Show a monthly budget crossing 80%/100% and point out the live unread badge & Notifications bell popover.
- **3:30–4:15 (Savings Goals & Borrow/Lend)**: Edit or contribute to a Savings Goal, then open **Borrow & Lend**, record a partial repayment, and note that IOUs stay separate from Monthly Income/Expenses.
- **4:15–5:00 (Settings & Admin Security Proof)**: Show Settings persistence and security summary, try `/admin` as a student (show `Admin Access Restricted` UI + explain `403` backend enforcement), then log into an admin account to show system health, Neon status, aggregate stats, and privacy protection.

---

## 10. Known Limitations & Future Improvements

- **Exchange Rates**: Cross-currency totals are intentionally kept separate because live FX conversion (`exchangeRateConfigured: false`) is not enabled without a third-party paid/keyed FX provider.
- **Subscriptions UI**: The `subscriptions` table and `dashboard.service.ts` aggregation hooks exist in the schema, while a dedicated recurring subscriptions CRUD UI is scoped for future enhancement.
- **Email Verification Delivery**: `emailVerified` defaults to `false` for local/free-tier setups where an external transactional SMTP provider is not configured.
