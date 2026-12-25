import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/lib/api-error";

export async function POST(req: NextRequest) {
  const { locale } = await req.json() as { locale: string };
  if (!["es", "en"].includes(locale)) {
    return apiError("INVALID_LOCALE", 400);
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set("locale", locale, { path: "/", maxAge: 60 * 60 * 24 * 365 });
  return res;
}
