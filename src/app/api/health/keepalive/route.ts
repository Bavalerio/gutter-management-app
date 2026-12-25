import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { apiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

// Pinged by Vercel Cron and GitHub Actions so the free Supabase project is never paused for inactivity.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return apiError("UNAUTHORIZED", 401);
  }

  try {
    await db.execute(sql`SELECT 1`);
    return NextResponse.json({ ok: true, at: new Date().toISOString() });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 503 });
  }
}
