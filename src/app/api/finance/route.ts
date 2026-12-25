import { NextRequest, NextResponse } from "next/server";
import { recordExpense, recordIncome, getTransactions } from "@/modules/finance";
import type { CreateTransactionInput } from "@/modules/finance";
import { requireAuth } from "@/lib/require-auth";
import { validateTransactionInput } from "@/modules/finance/validation";
import { apiError, errorResponse } from "@/lib/api-error";

// Admin-only: the ledger includes payroll-derived rows (salary advances name the
// employee), and the Finanzas page/nav are already admin-only.
export async function GET() {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);
  if (user.role !== "admin") return apiError("ADMIN_REQUIRED", 403);
  try {
    const tx = await getTransactions();
    return NextResponse.json(tx);
  } catch (e) {
    return errorResponse(e, 500);
  }
}

export async function POST(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);
  if (user.role !== "admin") return apiError("ADMIN_REQUIRED", 403);

  try {
    const body = validateTransactionInput(await req.json().catch(() => null));
    const input: CreateTransactionInput = { ...body, created_by: user.id };
    if (body.tipo === "ingreso") {
      await recordIncome(input);
    } else {
      await recordExpense(input);
    }
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    return errorResponse(e, 400);
  }
}
