import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/require-auth";
import { fetchSellRate } from "@/lib/exchange-rate";

export async function GET() {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  try {
    const rate = await fetchSellRate();
    return NextResponse.json({ rate, source: rate ? "BCCR" : null });
  } catch {
    return NextResponse.json({ rate: null, source: null });
  }
}
