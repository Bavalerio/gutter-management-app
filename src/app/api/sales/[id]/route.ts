import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { editSaleHeader, editItemPrice } from "@/modules/sales";
import type { UpdateSaleHeaderInput } from "@/modules/sales";

async function requireAuth() {
  const sb = await getSupabaseServerClient();
  const { data: { user } } = await sb.auth.getUser();
  return user;
}

type PatchBody =
  | { type: "header"; changes: UpdateSaleHeaderInput; motivo?: string }
  | { type: "item_price"; item_id: string; new_price: number; motivo: string };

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
      if (!body.motivo?.trim() && Object.keys(body.changes).length > 0) {
        // motivo is optional for header edits but recommended
      }
      await editSaleHeader(ventaId, body.changes, user.id, body.motivo);
    } else if (body.type === "item_price") {
      if (!body.motivo?.trim()) {
        return NextResponse.json({ error: "El motivo es obligatorio al cambiar un precio." }, { status: 400 });
      }
      await editItemPrice(body.item_id, ventaId, body.new_price, user.id, body.motivo);
    } else {
      return NextResponse.json({ error: "Tipo de edición no válido" }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
