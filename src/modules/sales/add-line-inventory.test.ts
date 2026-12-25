// @vitest-environment node
/**
 * Integration tests against the real local Postgres (see src/__tests__/helpers/db.ts).
 * Each test runs in a rolled-back transaction. Skipped when DATABASE_URL is not local.
 */
import { describe, it, expect, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import { schema } from "@/db";
import type { DbExecutor } from "@/db/executor";
import { isLocalDatabase, withRollback, closeDb } from "@/__tests__/helpers/db";
import { addVentaItem } from "./queries";

async function crearArticulo(tx: DbExecutor, cantidad = "10") {
  const [row] = await tx.insert(schema.inventoryItems).values({
    categoria: "lamina", nombre: `Lamina test ${crypto.randomUUID().slice(0, 8)}`, cantidad, precio: "1000",
  }).returning();
  return row;
}

// The audit log references profiles, so reuse a user that already exists in the local seed.
async function crearUsuario(tx: DbExecutor) {
  const [row] = await tx.select({ id: schema.profiles.id }).from(schema.profiles).limit(1);
  if (!row) throw new Error("Local database has no profile; run the seed first");
  return row.id;
}

async function crearVenta(tx: DbExecutor, tipo: "factura" | "proforma") {
  const [row] = await tx.insert(schema.ventas).values({
    numero_factura: `T-${crypto.randomUUID().slice(0, 8)}`,
    fecha: "2026-12-25", subtotal: "0", total: "0", moneda: "CRC", pais: "CR", tipo,
  }).returning();
  return row;
}

const stockDe = async (tx: DbExecutor, id: string) =>
  Number((await tx.select().from(schema.inventoryItems).where(eq(schema.inventoryItems.id, id)))[0].cantidad);

describe.skipIf(!isLocalDatabase())("addVentaItem inventory (local Postgres)", () => {
  afterAll(closeDb);

  it("deducts stock and stores item_id when a material line is added to an invoice", () => withRollback(async tx => {
    const art = await crearArticulo(tx, "10");
    const user = await crearUsuario(tx);
    const venta = await crearVenta(tx, "factura");

    await addVentaItem(venta.id, { item_type: "lamina", item_id: art.id, descripcion: "Lamina", cantidad: 3, precio_unitario: 1000 }, user, tx);

    expect(await stockDe(tx, art.id)).toBe(7);
    const [line] = await tx.select().from(schema.ventaItems).where(eq(schema.ventaItems.venta_id, venta.id));
    expect(line.item_id).toBe(art.id);
    const [v] = await tx.select().from(schema.ventas).where(eq(schema.ventas.id, venta.id));
    expect(Number(v.total)).toBe(3000);
  }));

  it("rejects the line and leaves stock untouched when there is not enough", () => withRollback(async tx => {
    const art = await crearArticulo(tx, "2");
    const user = await crearUsuario(tx);
    const venta = await crearVenta(tx, "factura");

    await expect(
      addVentaItem(venta.id, { item_type: "lamina", item_id: art.id, descripcion: "Lamina", cantidad: 5, precio_unitario: 1000 }, user, tx),
    ).rejects.toThrow(/Stock insuficiente/);

    expect(await stockDe(tx, art.id)).toBe(2);
    expect(await tx.select().from(schema.ventaItems).where(eq(schema.ventaItems.venta_id, venta.id))).toHaveLength(0);
  }));

  it("does not move stock for a proforma (it is taken when the proforma is converted)", () => withRollback(async tx => {
    const art = await crearArticulo(tx, "10");
    const user = await crearUsuario(tx);
    const venta = await crearVenta(tx, "proforma");

    await addVentaItem(venta.id, { item_type: "lamina", item_id: art.id, descripcion: "Lamina", cantidad: 4, precio_unitario: 1000 }, user, tx);

    expect(await stockDe(tx, art.id)).toBe(10);
    const [line] = await tx.select().from(schema.ventaItems).where(eq(schema.ventaItems.venta_id, venta.id));
    expect(line.item_id).toBe(art.id);
  }));

  it("requires an inventory item for material lines and rejects a mismatched category", () => withRollback(async tx => {
    const art = await crearArticulo(tx);
    const user = await crearUsuario(tx);
    const venta = await crearVenta(tx, "factura");

    await expect(addVentaItem(venta.id, { item_type: "lamina", descripcion: "x", cantidad: 1, precio_unitario: 1 }, user, tx))
      .rejects.toThrow(/Seleccione un artículo/);
    await expect(addVentaItem(venta.id, { item_type: "canoa", item_id: art.id, descripcion: "x", cantidad: 1, precio_unitario: 1 }, user, tx))
      .rejects.toThrow(/no corresponde/);
  }));

  it("adds service lines without touching inventory", () => withRollback(async tx => {
    const user = await crearUsuario(tx);
    const venta = await crearVenta(tx, "factura");
    await addVentaItem(venta.id, { item_type: "servicio", descripcion: "Instalación", cantidad: 1, precio_unitario: 5000 }, user, tx);
    const [line] = await tx.select().from(schema.ventaItems).where(eq(schema.ventaItems.venta_id, venta.id));
    expect(line.item_id).toBeNull();
  }));

  it("voiding the invoice returns the stock of lines added later", () => withRollback(async tx => {
    const art = await crearArticulo(tx, "10");
    const user = await crearUsuario(tx);
    const venta = await crearVenta(tx, "factura");
    await addVentaItem(venta.id, { item_type: "lamina", item_id: art.id, descripcion: "Lamina", cantidad: 3, precio_unitario: 1000 }, user, tx);
    expect(await stockDe(tx, art.id)).toBe(7);

    await tx.execute(sqlVoid(venta.id, user));

    expect(await stockDe(tx, art.id)).toBe(10);
  }));
});

import { sql } from "drizzle-orm";
const sqlVoid = (ventaId: string, userId: string) => sql`SELECT public.void_sale(${ventaId}::uuid, ${userId}::text, 'test')`;
