import { NextRequest, NextResponse } from "next/server";
import { editSaleHeader, editItemPrice, anularVenta, cambiarEstado, convertirProforma } from "@/modules/sales";
import type { UpdateSaleHeaderInput, VentaEstado } from "@/modules/sales";
import { requireAuth } from "@/lib/require-auth";

type PatchBody =
  | { type: "header"; changes: UpdateSaleHeaderInput; motivo?: string }
  | { type: "item_price"; item_id: string; new_price: number; motivo: string }
  | { type: "void"; motivo: string }
  | { type: "estado"; estado: VentaEstado; motivo?: string }
  | { type: "convert" };

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { id: ventaId } = await params;
  const body = await req.json() as PatchBody;

  try {
    if (body.type === "header") {
      await editSaleHeader(ventaId, body.changes, user.id, body.motivo);
    } else if (body.type === "item_price") {
      if (!body.motivo?.trim()) {
        return NextResponse.json({ error: "El motivo es obligatorio al cambiar un precio." }, { status: 400 });
      }
      await editItemPrice(body.item_id, ventaId, body.new_price, user.id, body.motivo);
    } else if (body.type === "void") {
      if (user.role !== "admin") {
        return NextResponse.json({ error: "Solo los administradores pueden anular facturas o proformas." }, { status: 403 });
      }
      if (!body.motivo?.trim()) {
        return NextResponse.json({ error: "El motivo es obligatorio para anular una factura." }, { status: 400 });
      }
      await anularVenta(ventaId, user.id, body.motivo);
    } else if (body.type === "estado") {
      await cambiarEstado(ventaId, body.estado, user.id, body.motivo);
    } else if (body.type === "convert") {
      const numeroFactura = await convertirProforma(ventaId, user.id);
      return NextResponse.json({ ok: true, numero_factura: numeroFactura });
    } else {
      return NextResponse.json({ error: "Tipo de edición no válido" }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
