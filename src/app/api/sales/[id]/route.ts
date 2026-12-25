import { NextRequest, NextResponse } from "next/server";
import { editSaleHeader, editItemPrice, anularVenta, cambiarEstado, convertirProforma } from "@/modules/sales";
import type { UpdateSaleHeaderInput, VentaEstado } from "@/modules/sales";
import { requireAuth } from "@/lib/require-auth";
import { apiError, errorResponse } from "@/lib/api-error";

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
  if (!user) return apiError("UNAUTHORIZED", 401);

  const { id: ventaId } = await params;
  const body = await req.json() as PatchBody;

  try {
    if (body.type === "header") {
      await editSaleHeader(ventaId, body.changes, user.id, body.motivo);
    } else if (body.type === "item_price") {
      if (!body.motivo?.trim()) {
        return apiError("PRICE_REASON_REQUIRED", 400);
      }
      await editItemPrice(body.item_id, ventaId, body.new_price, user.id, body.motivo);
    } else if (body.type === "void") {
      if (user.role !== "admin") {
        return apiError("ADMIN_REQUIRED", 403);
      }
      if (!body.motivo?.trim()) {
        return apiError("VOID_REASON_REQUIRED", 400);
      }
      await anularVenta(ventaId, user.id, body.motivo);
    } else if (body.type === "estado") {
      await cambiarEstado(ventaId, body.estado, user.id, body.motivo);
    } else if (body.type === "convert") {
      const numeroFactura = await convertirProforma(ventaId, user.id);
      return NextResponse.json({ ok: true, numero_factura: numeroFactura });
    } else {
      return apiError("INVALID_EDIT_TYPE", 400);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e, 400);
  }
}
