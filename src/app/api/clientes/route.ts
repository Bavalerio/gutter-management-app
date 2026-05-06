import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/require-auth";
import { fetchClientes, createCliente } from "@/modules/clientes";

export async function GET(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const q = req.nextUrl.searchParams.get("q") ?? undefined;
  const clientes = await fetchClientes(q);
  return NextResponse.json(clientes);
}

export async function POST(req: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const body = await req.json();
  const { nombre, telefono, email, pais, id_tipo, id_numero, notas } = body;

  if (!nombre?.trim()) {
    return NextResponse.json({ error: "El nombre es requerido" }, { status: 400 });
  }
  if (!pais || !["CR", "PA"].includes(pais)) {
    return NextResponse.json({ error: "País inválido" }, { status: 400 });
  }

  const cliente = await createCliente({
    nombre, telefono, email, pais, id_tipo, id_numero, notas,
    created_by: user.id,
  });
  return NextResponse.json(cliente, { status: 201 });
}
