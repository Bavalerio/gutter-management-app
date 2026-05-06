import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const isLocal = process.env.DATABASE_URL?.includes("127.0.0.1") || process.env.DATABASE_URL?.includes("localhost");

const client = postgres(process.env.DATABASE_URL!, {
  prepare: false,
  ssl: isLocal ? false : "require",
  // Serverless-safe pool: 1 connection per function instance prevents
  // pool exhaustion when Next.js prefetches all sidebar links in parallel.
  max: 1,
  idle_timeout: 20,
  connect_timeout: 30, // pooler cold-start can take up to ~20s on Supabase free tier
});

export const db = drizzle(client, { schema });
export * as schema from "./schema";
