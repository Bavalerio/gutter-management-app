# DS Valerio — Gutter Management App

Web app to run a sheet-metal / gutter business across **Costa Rica (₡ CRC)** and **Panamá ($ USD)**: inventory, sales and invoices, customers, contracts, finance, payroll and a weekly report. Amounts in one currency are never mixed with the other.

The UI is bilingual (Spanish / English) and has light, dark and system themes.

## Features

| Module | What it does |
| --- | --- |
| Dashboard | Sales count, inventory totals and low-stock alerts, balance per country (admin only) |
| Inventory | Sheets, gutters, downspouts, ridges, cones, screws, sealants, tools and other materials, with low-stock thresholds |
| Sales | Invoices and proformas (PF- numbers, convertible to an invoice), automatic stock deduction, price changes and voids with an audit trail, PDF export, USD pricing with an editable BCCR exchange rate |
| Customers | Customer directory with search and soft deactivation |
| Contracts | Draft contracts are editable, every change is recorded with the user, status flow draft / signed / cancelled, PDF export |
| Finance | Income and expenses per country (sales post income automatically), admin only |
| Payroll | Weekly attendance, salary advances and net pay per employee, admin only |
| Weekly report | HTML email with summary, sales and payroll tables, sent every Monday 8:00 a.m. (Costa Rica time) |
| Settings | Profile, default country, user and role management (admin only) |

Roles: **admin** (everything) and **member** (no dashboard, finance, payroll, voiding invoices, deactivating customers or user management).

## Tech stack

- [Next.js](https://nextjs.org) 16 (App Router) + React 19 + TypeScript
- [Tailwind CSS](https://tailwindcss.com) 3 with CSS-variable palettes for theming
- [Clerk](https://clerk.com) for authentication
- [Supabase](https://supabase.com) Postgres, accessed server-side with [Drizzle ORM](https://orm.drizzle.team) and `postgres`
- [next-intl](https://next-intl.dev) for i18n, [SWR](https://swr.vercel.app) for client data fetching, [react-hook-form](https://react-hook-form.com) + [zod](https://zod.dev) for forms
- [@react-pdf/renderer](https://react-pdf.org) for PDFs, [Nodemailer](https://nodemailer.com) for the weekly report email
- [Vitest](https://vitest.dev) + Testing Library for tests, ESLint for linting
- Deployed on [Vercel](https://vercel.com)

> This project uses a recent Next.js with breaking changes from older versions. Check `node_modules/next/dist/docs/` before changing framework-level code.

## Getting started

### Prerequisites

- Node.js 22 or newer (`.nvmrc` pins 24)
- npm
- Docker and the [Supabase CLI](https://supabase.com/docs/guides/local-development) for a local database
- A [Clerk](https://dashboard.clerk.com) application

### Setup

```bash
git clone git@github.com:Bavalerio/gutter-management-app.git
cd gutter-management-app
npm ci
cp .env.example .env.local   # then fill in the values below
```

### Local database

```bash
supabase start        # Postgres on 127.0.0.1:54322, Studio on http://localhost:54323
supabase db reset     # applies supabase/migrations and supabase/seed.sql
```

Use this connection string in `.env.local`:

```
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
```

The app disables SSL automatically for `localhost` / `127.0.0.1` URLs.

### Run

```bash
npm run dev           # http://localhost:3000
```

### Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase project keys |
| `DATABASE_URL` | Direct Postgres connection used by Drizzle |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk keys |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL`, `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL` | Clerk redirects |
| `GMAIL_FROM`, `GMAIL_APP_PASSWORD`, `REPORT_RECIPIENTS` | Gmail sender, its app password, and a comma-separated list of report recipients. All three are required: there are no defaults, and the weekly report returns an error naming any that are missing |
| `CRON_SECRET` | Bearer secret that protects the cron endpoints (`/api/reports/weekly`, `/api/health/keepalive`) |

Never commit `.env.local`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js development, production build and server |
| `npm run lint` | ESLint (flat config, `eslint-config-next`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` / `test:watch` / `test:coverage` | Vitest |
| `npm run db:generate` / `db:migrate` / `db:push` / `db:studio` / `db:check` | Drizzle Kit helpers |

## Project structure

```
src/
  app/
    (dashboard)/   Authenticated pages (dashboard, ventas, inventario, clientes, contratos, finanzas, personal, configuracion)
    api/           Route handlers (sales, contratos, inventory, reports, health, ...)
    sign-in/       Clerk sign-in
  modules/         Domain modules; import only from a module's index.ts, never from its queries
  components/      Shared UI (ui/: Tooltip, IconButton, ConfirmDialog; layout/: Sidebar, TopBar, ThemeToggle, ...)
  db/              Drizzle schema and client
  lib/, hooks/     Utilities (currency formatting, exchange rate, theme, useSavingAction, ...)
  proxy.ts         Clerk middleware: auth and role-based route protection
messages/          es.json and en.json (keep keys in sync, a test enforces it)
supabase/
  migrations/      SQL migrations, applied in filename order
  seed.sql         Local seed data
```

## Dates and timezones

Vercel and Postgres run on UTC, but the business runs on local time: Costa Rica is UTC-6 and Panama UTC-5, so after 6 p.m. the UTC date is already tomorrow. A record's `fecha` is the local date **of its own country**, and the year in `F-` / `PF-` / `C-` numbers is the local year.

- TypeScript: `src/lib/business-date.ts` (`todayIn(pais)`, `yearIn(pais)`, `previousWeekRange`, ...). Dates travel as `"YYYY-MM-DD"` strings; never use `new Date().toISOString().slice(0, 10)` for a business date.
- SQL: `public.business_today(pais)` and `public.business_year(pais)`. Never `CURRENT_DATE` / `NOW()::date` for a business date.
- Keep the two timezone maps in sync. `supabase/maintenance/audit-business-dates.sql` is a read-only query that finds rows saved with a shifted date.

## Database migrations

Migrations live in `supabase/migrations/`. Locally, `supabase db reset` applies them all. For the hosted Supabase project, run each new migration in the SQL editor **before** deploying code that depends on it.

Business rules such as creating a sale, voiding it or converting a proforma run as `SECURITY DEFINER` Postgres functions (`create_sale_atomic`, `void_sale`, `convert_proforma_to_sale`) so stock and finance stay consistent.

## Scheduled jobs

Defined in `vercel.json` and protected by `CRON_SECRET`:

- `GET /api/reports/weekly` — Mondays 14:00 UTC, builds the weekly report and emails it as HTML tables. Requires `CRON_SECRET` (rejects everything if it is not configured).
- `GET /api/health/keepalive` — every 2 days, runs `SELECT 1` so the free Supabase project is not paused for inactivity. A GitHub Actions workflow (`.github/workflows/keepalive.yml`) pings the same endpoint as a backup.

## CI/CD

- **CI** (`.github/workflows/ci.yml`): lint, typecheck, tests and build on every pull request and on pushes to `main` / `develop`; a `database` job that applies every migration plus the seed to a fresh Supabase Postgres and runs the full suite including the database integration tests; and a blocking production dependency audit (`npm audit --omit=dev --audit-level=high`).
- **Manual runs** (Actions tab, "Run workflow"): `Supabase keepalive` pings the keep-alive endpoint, and `Weekly report (manual run)` generates and emails the weekly report on demand (optionally for a given Monday). The latter sends the real email.
- **Deploys**: Vercel builds previews for branches and deploys `main` to production.
- Required GitHub Actions secrets: `CRON_SECRET`, `APP_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`.

## Workflow

Feature branches are merged into `develop` through pull requests, and `develop` is merged into `main` to release. Commit messages and identifiers are written in English; UI text goes through `next-intl`.

## License

Copyright (c) DS Valerio. All rights reserved.

The source code is public so it can be read and reviewed, but no license is granted: you may not use, copy, modify, distribute or run it for your own purposes without written permission from the owner.

## Security

Please report vulnerabilities privately through the repository's **Security** tab (private vulnerability reporting) instead of opening a public issue. Never commit credentials; configuration lives in environment variables (see `.env.example`).
