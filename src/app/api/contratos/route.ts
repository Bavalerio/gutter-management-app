import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/require-auth";
import { fetchContratos, createContrato } from "@/modules/contratos";
import type { CreateContratoInput } from "@/modules/contratos";

export async function GET() {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const data = await fetchContratos();
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const body = await req.json() as Omit<CreateContratoInput, "created_by">;
  if (!body.cliente_nombre?.trim() || !body.descripcion?.trim() || !body.monto) {
    return NextResponse.json({ error: "Datos incompletos" }, { status: 400 });
  }

  const contrato = await createContrato({ ...body, created_by: user.id });
  return NextResponse.json(contrato, { status: 201 });
}
