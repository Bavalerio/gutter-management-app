import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/require-auth";
import { updateContrato, updateContratoEstado } from "@/modules/contratos";
import type { ContratoEstado, UpdateContratoInput } from "@/modules/contratos";
import { validateContratoInput } from "@/modules/contratos/validation";
import { apiError, errorResponse } from "@/lib/api-error";
import { errorInfo } from "@/lib/errors";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);

  const { id } = await params;
  const { estado } = await req.json() as { estado: ContratoEstado };

  if (!["borrador", "firmado", "cancelado"].includes(estado)) {
    return apiError("INVALID_STATE", 400);
  }

  try {
    await updateContratoEstado(id, estado, user.id, user.role === "admin");
  } catch (e) {
    return errorResponse(e, errorInfo(e).code === "ADMIN_REQUIRED" ? 403 : 404);
  }
  return NextResponse.json({ ok: true });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);

  const { id } = await params;
  let body: UpdateContratoInput;
  try {
    body = validateContratoInput(await req.json().catch(() => null));
  } catch (e) {
    return errorResponse(e, 400);
  }

  try {
    const contrato = await updateContrato(id, body, user.id);
    return NextResponse.json(contrato);
  } catch (e) {
    return errorResponse(e, errorInfo(e).code === "CONTRACT_NOT_FOUND" ? 404 : 409);
  }
}
