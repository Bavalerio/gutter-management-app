# Drizzle ORM Migration Workflow

This directory contains Drizzle-generated migrations. All schema changes from this point forward are managed here instead of `supabase/migrations/`.

## Background

Migrations 001–016 in `supabase/migrations/` were applied historically via the Supabase CLI. Going forward, use the Drizzle workflow below for all schema changes.

## Workflow

### 1. After changing `src/db/schema.ts`, generate a migration

```bash
npm run db:generate
```

Drizzle compares the current schema against the last migration snapshot and produces a new `.sql` file in `drizzle/migrations/`. Review this file before applying it.

### 2. Apply migrations to the database

```bash
npm run db:migrate
```

Drizzle applies any unapplied migrations in order. It tracks applied migrations in the `__drizzle_migrations` table in your database.

### Applying to remote Supabase

Set `DATABASE_URL` to the **direct connection string** (not the pooler):

- Go to Supabase Dashboard → Settings → Database → Connection string → URI
- Use port **5432** (direct), not 6543 (pooler / PgBouncer)
- The URL format is: `postgresql://postgres:[password]@db.[project-ref].supabase.co:5432/postgres`

Then run:

```bash
DATABASE_URL="postgresql://postgres:..." npm run db:migrate
```

Or export it in your shell / `.env.local` and run `npm run db:migrate` normally.

### 3. Development rapid iteration (local only)

```bash
npm run db:push
```

Pushes schema changes directly to the database without creating migration files. Useful when iterating quickly against a local or throwaway database.

WARNING: Never use `db:push` on production. Always use `db:generate` + `db:migrate` for any environment that holds real data.

## Other commands

| Command | Purpose |
|---|---|
| `npm run db:generate` | Generate a new migration from schema changes |
| `npm run db:migrate` | Apply pending migrations to the database |
| `npm run db:push` | Push schema directly (dev/local only) |
| `npm run db:studio` | Open Drizzle Studio (visual DB browser) |
| `npm run db:check` | Validate migration files for consistency |

## Environment variables

Ensure `DATABASE_URL` is set in `.env.local` (or exported in your shell) before running any `db:*` command.
