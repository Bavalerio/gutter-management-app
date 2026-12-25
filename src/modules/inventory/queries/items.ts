import { db, schema } from "@/db";
import { eq, asc } from "drizzle-orm";
import type { DbExecutor } from "@/db/executor";
import { AppError } from "@/lib/errors";
import type { InventoryItem, InventoryItemType } from "../types";

function toModel(r: typeof schema.inventoryItems.$inferSelect): InventoryItem {
  return {
    ...r,
    categoria: r.categoria as InventoryItemType,
    cantidad: Number(r.cantidad),
    precio: r.precio != null ? Number(r.precio) : null,
    atributos: (r.atributos as Record<string, unknown>) ?? {},
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
  };
}

export async function fetchItems(categoria?: InventoryItemType): Promise<InventoryItem[]> {
  const q = db.select().from(schema.inventoryItems);
  const rows = categoria
    ? await q.where(eq(schema.inventoryItems.categoria, categoria)).orderBy(asc(schema.inventoryItems.nombre))
    : await q.orderBy(asc(schema.inventoryItems.categoria), asc(schema.inventoryItems.nombre));
  return rows.map(toModel);
}

export async function fetchItemById(id: string): Promise<InventoryItem | null> {
  const rows = await db.select().from(schema.inventoryItems)
    .where(eq(schema.inventoryItems.id, id)).limit(1);
  return rows[0] ? toModel(rows[0]) : null;
}

export async function createInventoryItem(data: {
  categoria: InventoryItemType;
  nombre: string;
  cantidad: number;
  precio?: number | null;
  atributos: Record<string, unknown>;
  notas?: string | null;
  created_by?: string | null;
}, executor: DbExecutor = db): Promise<InventoryItem> {
  return executor.transaction(async tx => {
    const rows = await tx.insert(schema.inventoryItems).values({
      categoria:  data.categoria,
      nombre:     data.nombre,
      cantidad:   String(data.cantidad),
      precio:     data.precio != null ? String(data.precio) : null,
      atributos:  data.atributos,
      notas:      data.notas ?? null,
      created_by: data.created_by ?? null,
      updated_by: data.created_by ?? null,
    }).returning();
    const item = toModel(rows[0]);

    await tx.insert(schema.inventoryChanges).values({
      item_id:    item.id,
      changed_by: data.created_by ?? null,
      accion:     "crear",
      snapshot:   item as unknown as Record<string, unknown>,
    });

    return item;
  });
}

export async function updateInventoryItem(
  id: string,
  data: {
    nombre?: string;
    cantidad?: number;
    precio?: number | null;
    atributos?: Record<string, unknown>;
    notas?: string | null;
    updated_by?: string | null;
  },
  executor: DbExecutor = db,
): Promise<InventoryItem> {
  return executor.transaction(async tx => {
    const [previousRow] = await tx.select().from(schema.inventoryItems)
      .where(eq(schema.inventoryItems.id, id)).for("update");
    if (!previousRow) throw new AppError("ITEM_NOT_FOUND");

    const rows = await tx.update(schema.inventoryItems).set({
      ...(data.nombre     !== undefined && { nombre:    data.nombre }),
      ...(data.cantidad   !== undefined && { cantidad:  String(data.cantidad) }),
      ...(data.precio     !== undefined && { precio:    data.precio != null ? String(data.precio) : null }),
      ...(data.atributos  !== undefined && { atributos: data.atributos }),
      ...(data.notas      !== undefined && { notas:     data.notas }),
      updated_by: data.updated_by ?? null,
      updated_at: new Date(),
    }).where(eq(schema.inventoryItems.id, id)).returning();

    await tx.insert(schema.inventoryChanges).values({
      item_id:    id,
      changed_by: data.updated_by ?? null,
      accion:     "actualizar",
      snapshot:   toModel(previousRow) as unknown as Record<string, unknown>,
    });

    return toModel(rows[0]);
  });
}

/** Deletes the item and records the removal (with a snapshot) in the same transaction. */
export async function deleteInventoryItem(id: string, userId?: string | null, executor: DbExecutor = db): Promise<void> {
  await executor.transaction(async tx => {
    const [row] = await tx.select().from(schema.inventoryItems)
      .where(eq(schema.inventoryItems.id, id)).for("update");
    if (!row) throw new AppError("ITEM_NOT_FOUND");

    await tx.insert(schema.inventoryChanges).values({
      item_id:    id,
      changed_by: userId ?? null,
      accion:     "eliminar",
      snapshot:   toModel(row) as unknown as Record<string, unknown>,
    });
    await tx.delete(schema.inventoryItems).where(eq(schema.inventoryItems.id, id));
  });
}
