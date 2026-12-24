import type { PgDatabase } from "drizzle-orm/pg-core";
import type { PostgresJsQueryResultHKT } from "drizzle-orm/postgres-js";
import type * as schema from "./schema";

/**
 * Anything that can run Drizzle queries against this schema: the shared `db`
 * or a transaction handle (`PgTransaction` extends `PgDatabase`). Query
 * functions accept it as an optional last parameter so callers can compose
 * them inside a larger transaction and tests can run them under rollback.
 */
export type DbExecutor = PgDatabase<PostgresJsQueryResultHKT, typeof schema>;
