import { NextRequest, NextResponse } from "next/server";
import { recordExpense, recordIncome, getTransactions } from "@/modules/finance";
import type { CreateTransactionInput } from "@/modules/finance";
import { requireAuth } from "@/lib/require-auth";

// Admin-only: the ledger includes payroll-derived rows (salary advances name the
// employee), and the Finanzas page/nav are already admin-only.
export async function GET() {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Se requieren permisos de administrador" }, { status: 403 });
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
  if (user.role !== "admin") return NextResponse.json({ error: "Se requieren permisos de administrador" }, { status: 403 });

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
