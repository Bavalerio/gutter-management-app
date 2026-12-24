/**
 * Helpers for integration tests that hit the real (local) Postgres.
 *
 * Usage:
 *   // @vitest-environment node
 *   describe.skipIf(!isLocalDatabase())("...", () => {
 *     it("...", () => withRollback(async tx => { ... }));
 *   });
 *
 * Every test runs inside a transaction that is always rolled back, so no rows
 * survive. Code under test must accept an injectable executor (`tx`); nested
 * `tx.transaction()` calls become savepoints.
 */
import { db } from "@/db";
import type { DbExecutor } from "@/db/executor";

/** True only when DATABASE_URL points to a local DB. Guards against ever writing to a remote database. */
export function isLocalDatabase(): boolean {
  const url = process.env.DATABASE_URL;
  if (!url) return false;
  try {
    const { hostname } = new URL(url);
    return hostname === "127.0.0.1" || hostname === "localhost";
  } catch {
    return false;
  }
}

class Rollback extends Error {
  constructor() {
    super("rollback");
  }
}

/** Run `fn` inside a transaction that is always rolled back. Re-throws any error from `fn`. */
export async function withRollback(fn: (tx: DbExecutor) => Promise<void>): Promise<void> {
  try {
    await db.transaction(async tx => {
      await fn(tx);
      throw new Rollback();
    });
  } catch (e) {
    if (!(e instanceof Rollback)) throw e;
  }
}

/** Close the shared connection pool so the test worker can exit promptly. */
export async function closeDb(): Promise<void> {
  await db.$client.end({ timeout: 5 });
}
