// @vitest-environment node
/**
 * Inventory item lifecycle against the real local Postgres (rolled back, skipped elsewhere).
 * Regression: deleting an item used to fail with a foreign-key error while recording the
 * deletion, and the cascade wiped the item's history.
 */
import { describe, it, expect, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import { schema } from "@/db";
import type { DbExecutor } from "@/db/executor";
import { isLocalDatabase, withRollback, closeDb } from "@/__tests__/helpers/db";
import { createInventoryItem, updateInventoryItem, deleteInventoryItem } from "./items";

async function usuario(tx: DbExecutor) {
  const [row] = await tx.select({ id: schema.profiles.id }).from(schema.profiles).limit(1);
  if (!row) throw new Error("Local database has no profile; run the seed first");
  return row.id;
}

const historia = (tx: DbExecutor, id: string) =>
  tx.select().from(schema.inventoryChanges).where(eq(schema.inventoryChanges.item_id, id));

describe.skipIf(!isLocalDatabase())("inventory items (local Postgres)", () => {
  afterAll(closeDb);

  it("creates, updates and deletes an item keeping the whole history, including the deletion", () => withRollback(async tx => {
    const user = await usuario(tx);
    const item = await createInventoryItem({ categoria: "lamina", nombre: "Lamina test", cantidad: 5, precio: 100, atributos: {}, created_by: user }, tx);
    await updateInventoryItem(item.id, { cantidad: 8, updated_by: user }, tx);

    await deleteInventoryItem(item.id, user, tx);

    expect(await tx.select().from(schema.inventoryItems).where(eq(schema.inventoryItems.id, item.id))).toHaveLength(0);
    const log = await historia(tx, item.id);
    expect(log.map(l => l.accion).sort()).toEqual(["actualizar", "crear", "eliminar"]);
    const removal = log.find(l => l.accion === "eliminar")!;
    expect(removal.changed_by).toBe(user);
    expect((removal.snapshot as { nombre: string }).nombre).toBe("Lamina test");
  }));

  it("reports a missing item instead of silently succeeding", () => withRollback(async tx => {
    const missing = "00000000-0000-0000-0000-000000000000";
    await expect(deleteInventoryItem(missing, null, tx)).rejects.toThrow(/no encontrado/);
    await expect(updateInventoryItem(missing, { cantidad: 1 }, tx)).rejects.toThrow(/no encontrado/);
  }));
});
