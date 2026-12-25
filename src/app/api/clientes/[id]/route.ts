import { NextRequest, NextResponse } from "next/server";
import { requireAuth, requireAdmin } from "@/lib/require-auth";
import { getClienteById, updateCliente, deactivateCliente } from "@/modules/clientes";
import { apiError, errorResponse } from "@/lib/api-error";
import { normalizeEmail } from "@/modules/clientes/validation";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);

  const { id } = await params;
  const cliente = await getClienteById(id);
  if (!cliente) return apiError("CLIENT_NOT_FOUND", 404);
  return NextResponse.json(cliente);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);

  const { id } = await params;
  const body = await req.json();
  const { nombre, telefono, email, pais, id_tipo, id_numero, notas } = body;

  if (nombre !== undefined && !nombre?.trim()) {
    return apiError("NAME_EMPTY", 400);
  }

  if (pais !== undefined && !["CR", "PA"].includes(pais)) {
    return apiError("INVALID_COUNTRY", 400);
  }

  try {
    const updated = await updateCliente(id, { nombre: nombre?.trim(), telefono, email: normalizeEmail(email), pais, id_tipo, id_numero, notas });
    return NextResponse.json(updated);
  } catch (e) {
    return errorResponse(e, 400);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireAdmin();
  if (!user) return apiError("ADMIN_REQUIRED", 403);

  const { id } = await params;
  await deactivateCliente(id);
  return NextResponse.json({ ok: true });
}
