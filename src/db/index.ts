import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const isLocal = process.env.DATABASE_URL?.includes("127.0.0.1") || process.env.DATABASE_URL?.includes("localhost");

const client = postgres(process.env.DATABASE_URL!, {
  prepare: false,
  ssl: isLocal ? false : "require",
  max: 5,
  idle_timeout: 10,
  connect_timeout: 10,
});

export const db = drizzle(client, { schema });
export * as schema from "./schema";
