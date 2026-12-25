import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/require-auth";
import { db, schema } from "@/db";
import { asc } from "drizzle-orm";
import type { InventoryItem } from "@/modules/inventory";
import { apiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requireAuth();
  if (!user) return apiError("UNAUTHORIZED", 401);

  const rows = await db
    .select()
    .from(schema.inventoryItems)
    .orderBy(asc(schema.inventoryItems.categoria), asc(schema.inventoryItems.nombre));

  const items: InventoryItem[] = rows.map(r => ({
    id:         r.id,
    categoria:  r.categoria as InventoryItem["categoria"],
    nombre:     r.nombre,
    cantidad:   Number(r.cantidad),
    precio:     r.precio != null ? Number(r.precio) : null,
    atributos:  (r.atributos as Record<string, unknown>) ?? {},
    notas:      r.notas ?? null,
    created_by: r.created_by ?? null,
    updated_by: r.updated_by ?? null,
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
  }));

  return NextResponse.json({ items });
}
