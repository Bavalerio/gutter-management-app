// @vitest-environment node
/**
 * Server-side validation of sale edits (found during production validation).
 * Pure checks run everywhere; the rest runs against the local Postgres inside a
 * rolled-back transaction and is skipped otherwise.
 */
import { describe, it, expect, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import { schema } from "@/db";
import type { DbExecutor } from "@/db/executor";
import { isLocalDatabase, withRollback, closeDb } from "@/__tests__/helpers/db";
import { sanitizeHeaderChanges, updateSaleHeader, updateVentaEstado, updateItemPrice } from "./queries";
import type { VentaEstado } from "./types";

describe("sanitizeHeaderChanges", () => {
  it("keeps only the editable fields, trimmed, with empty strings stored as null", () => {
    expect(sanitizeHeaderChanges({ cliente_nombre: "  Ana  ", cliente_tel: "", notas: null }))
      .toEqual({ cliente_nombre: "Ana", cliente_tel: null, notas: null });
  });

  it.each([
    [{ total: 123456 }],
    [{ anulada: true }],
    [{ cliente_nombre: "x", estado: "pagada" }],
    [{ cliente_nombre: 5 }],
    [{ cliente_nombre: "x".repeat(201) }],
    [{}],
    [null],
    [["cliente_nombre"]],
  ])("rejects %j", changes => {
    expect(() => sanitizeHeaderChanges(changes)).toThrow();
  });
});

// The audit log references profiles, so reuse a user from the local seed.
async function usuario(tx: DbExecutor) {
  const [row] = await tx.select({ id: schema.profiles.id }).from(schema.profiles).limit(1);
  if (!row) throw new Error("Local database has no profile; run the seed first");
  return row.id;
}

async function venta(tx: DbExecutor, over: Partial<typeof schema.ventas.$inferInsert> = {}) {
  const [row] = await tx.insert(schema.ventas).values({
    numero_factura: `T-${crypto.randomUUID().slice(0, 8)}`,
    fecha: "2026-12-25", subtotal: "9000", total: "9000", moneda: "CRC", pais: "CR", tipo: "factura",
    ...over,
  }).returning();
  const [item] = await tx.insert(schema.ventaItems).values({
    venta_id: row.id, item_type: "servicio", descripcion: "x", cantidad: "1", precio_unitario: "9000",
  }).returning();
  return { ...row, itemId: item.id };
}

const totalDe = async (tx: DbExecutor, id: string) =>
  Number((await tx.select().from(schema.ventas).where(eq(schema.ventas.id, id)))[0].total);

describe.skipIf(!isLocalDatabase())("sale edits (local Postgres)", () => {
  afterAll(closeDb);

  it("header edit changes only allowed fields and never the total", () => withRollback(async tx => {
    const user = await usuario(tx);
    const v = await venta(tx);

    await updateSaleHeader(v.id, { cliente_nombre: "Nuevo" }, user, undefined, tx);
    expect((await tx.select().from(schema.ventas).where(eq(schema.ventas.id, v.id)))[0].cliente_nombre).toBe("Nuevo");

    await expect(updateSaleHeader(v.id, { total: 1 } as never, user, undefined, tx)).rejects.toThrow();
    expect(await totalDe(tx, v.id)).toBe(9000);
  }));

  it("refuses to edit a voided sale", () => withRollback(async tx => {
    const user = await usuario(tx);
    const v = await venta(tx, { anulada: true, estado: "anulada" });
    await expect(updateSaleHeader(v.id, { notas: "x" }, user, undefined, tx)).rejects.toThrow(/anulada/);
    await expect(updateItemPrice(v.itemId, v.id, 1, user, "m", tx)).rejects.toThrow(/anulada/);
  }));

  it("payment state accepts only pendiente / abono / pagada and not on proformas", () => withRollback(async tx => {
    const user = await usuario(tx);
    const v = await venta(tx);
    await updateVentaEstado(v.id, "pagada", user, undefined, tx);
    expect((await tx.select().from(schema.ventas).where(eq(schema.ventas.id, v.id)))[0].estado).toBe("pagada");

    await expect(updateVentaEstado(v.id, "anulada", user, undefined, tx)).rejects.toThrow(/Estado inválido/);
    await expect(updateVentaEstado(v.id, "bogus" as VentaEstado, user, undefined, tx)).rejects.toThrow(/Estado inválido/);

    const p = await venta(tx, { tipo: "proforma" });
    await expect(updateVentaEstado(p.id, "pagada", user, undefined, tx)).rejects.toThrow(/Estado inválido/);
  }));

  it("price edit validates the amount and that the line belongs to the sale", () => withRollback(async tx => {
    const user = await usuario(tx);
    const a = await venta(tx);
    const b = await venta(tx);

    for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      await expect(updateItemPrice(a.itemId, a.id, bad, user, "m", tx)).rejects.toThrow(/inválidos/);
    }
    await expect(updateItemPrice(b.itemId, a.id, 5, user, "m", tx)).rejects.toThrow(/Item no encontrado/);
    expect(await totalDe(tx, a.id)).toBe(9000);
    expect(await totalDe(tx, b.id)).toBe(9000);

    await updateItemPrice(a.itemId, a.id, 5000, user, "ajuste", tx);
    expect(await totalDe(tx, a.id)).toBe(5000);
  }));
});
