import { NextRequest, NextResponse } from "next/server";
import { requireAuth, requireAdmin } from "@/lib/require-auth";
import { getClienteById, updateCliente, deactivateCliente } from "@/modules/clientes";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const { id } = await params;
  const cliente = await getClienteById(id);
  if (!cliente) return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  return NextResponse.json(cliente);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const { id } = await params;
  const body = await req.json();
  const { nombre, telefono, email, pais, id_tipo, id_numero, notas } = body;

  if (nombre !== undefined && !nombre?.trim()) {
    return NextResponse.json({ error: "El nombre no puede estar vacío" }, { status: 400 });
  }

  const updated = await updateCliente(id, { nombre: nombre?.trim(), telefono, email, pais, id_tipo, id_numero, notas });
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ error: "Solo administradores pueden desactivar clientes" }, { status: 403 });

  const { id } = await params;
  await deactivateCliente(id);
  return NextResponse.json({ ok: true });
}
