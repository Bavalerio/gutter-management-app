import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { recordExpense, recordIncome, getTransactions } from "@/modules/finance";
import type { CreateTransactionInput } from "@/modules/finance";

async function requireAuth() {
  const sb = await getSupabaseServerClient();
  const { data: { user } } = await sb.auth.getUser();
  return user;
}

export async function GET() {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    const tx = await getTransactions();
    return NextResponse.json(tx);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const body = await req.json() as CreateTransactionInput & { tipo: "ingreso" | "egreso" };
  try {
    const input = { ...body, created_by: user.id };
    if (body.tipo === "ingreso") {
      await recordIncome(input);
    } else {
      await recordExpense(input);
    }
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
