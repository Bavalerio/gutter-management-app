import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/require-auth";
import { updateContrato, updateContratoEstado } from "@/modules/contratos";
import type { ContratoEstado, UpdateContratoInput } from "@/modules/contratos";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { id } = await params;
  const { estado } = await req.json() as { estado: ContratoEstado };

  if (!["borrador", "firmado", "cancelado"].includes(estado)) {
    return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
  }

  try {
    await updateContratoEstado(id, estado, user.id);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { id } = await params;
  const body = await req.json() as UpdateContratoInput;
  if (!body.cliente_nombre?.trim() || !body.descripcion?.trim() || !(body.monto > 0)) {
    return NextResponse.json({ error: "Datos incompletos" }, { status: 400 });
  }

  try {
    const contrato = await updateContrato(id, body, user.id);
    return NextResponse.json(contrato);
  } catch (e) {
    const message = (e as Error).message;
    return NextResponse.json({ error: message }, { status: message === "Contrato no encontrado" ? 404 : 409 });
  }
}
