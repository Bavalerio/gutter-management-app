import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/require-auth";
import { updateContratoEstado } from "@/modules/contratos";
import type { ContratoEstado } from "@/modules/contratos";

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

  await updateContratoEstado(id, estado);
  return NextResponse.json({ ok: true });
}
