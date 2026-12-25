import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/require-auth";
import { fetchContratos, createContrato } from "@/modules/contratos";
import { validateContratoInput } from "@/modules/contratos/validation";
import { apiError, errorResponse } from "@/lib/api-error";

export async function GET() {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);

  const data = await fetchContratos();
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);

  try {
    const input = validateContratoInput(await req.json().catch(() => null));
    const contrato = await createContrato({ ...input, created_by: user.id });
    return NextResponse.json(contrato, { status: 201 });
  } catch (e) {
    return errorResponse(e, 400);
  }
}
