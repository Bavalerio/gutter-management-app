// @vitest-environment node
/**
 * Document numbering and stock errors of create_sale_atomic / convert_proforma_to_sale
 * (production validation report #9). Local Postgres only; each test is rolled back,
 * and sequence values are read inside the same transaction (nextval itself is not rolled back,
 * which is exactly the behavior under test).
 */
import { describe, it, expect, afterAll } from "vitest";
import { sql, eq } from "drizzle-orm";
import { schema } from "@/db";
import type { DbExecutor } from "@/db/executor";
import { isLocalDatabase, withRollback, closeDb } from "@/__tests__/helpers/db";
import { insertSaleAtomic, convertProformaToSale } from "./queries";
import { errorInfo } from "@/lib/errors";

async function usuario(tx: DbExecutor) {
  const [row] = await tx.select({ id: schema.profiles.id }).from(schema.profiles).limit(1);
  if (!row) throw new Error("Local database has no profile; run the seed first");
  return row.id;
}

async function articulo(tx: DbExecutor, cantidad: string) {
  const [row] = await tx.insert(schema.inventoryItems).values({
    categoria: "lamina", nombre: `Lamina numeracion ${crypto.randomUUID().slice(0, 6)}`, cantidad, precio: "1000",
  }).returning();
  return row;
}

// Existing numbers (seed data, real sales) may be ahead of a sequence in a database that was not seeded
// through supabase/seed.sql; move the sequences past them so a valid sale cannot collide. Sequences are
// not transactional, so this is harmless to leave behind.
async function alignSequences(tx: DbExecutor) {
  await tx.execute(sql`
    SELECT setval('public.factura_seq', GREATEST((SELECT COALESCE(MAX(substring(numero_factura FROM '[0-9]+$')::int), 0) FROM public.ventas WHERE numero_factura LIKE 'F-%'), (SELECT last_value FROM public.factura_seq))),
           setval('public.proforma_seq', GREATEST((SELECT COALESCE(MAX(substring(numero_factura FROM '[0-9]+$')::int), 0) FROM public.ventas WHERE numero_factura LIKE 'PF-%'), (SELECT last_value FROM public.proforma_seq)))
  `);
}

const seqValue = async (tx: DbExecutor, name: "factura_seq" | "proforma_seq") => {
  const rows = await tx.execute(sql`SELECT last_value::bigint AS v, is_called FROM ${sql.raw(`public.${name}`)}`);
  const r = rows[0] as { v: string; is_called: boolean };
  return r.is_called ? Number(r.v) : Number(r.v) - 1;
};

// A failing statement aborts the surrounding transaction; run it in a savepoint so the test can keep going.
const attempt = <T>(tx: DbExecutor, fn: (inner: DbExecutor) => Promise<T>) =>
  tx.transaction(inner => fn(inner)).catch(e => e as Error);

const venta = (user: string, itemId: string, cantidad: number, tipo: "factura" | "proforma" = "factura") => ({
  fecha: "2026-12-26", subtotal: 1000 * cantidad, total: 1000 * cantidad, moneda: "CRC" as const, pais: "CR" as const,
  tipo, created_by: user,
  items: [{ item_type: "lamina" as const, item_id: itemId, descripcion: "Lamina", cantidad, precio_unitario: 1000 }],
});

describe.skipIf(!isLocalDatabase())("sale numbering (local Postgres)", () => {
  afterAll(closeDb);

  it("a sale rejected for lack of stock does not consume an invoice number", () => withRollback(async tx => {
    const user = await usuario(tx);
    const art = await articulo(tx, "2");
    const before = await seqValue(tx, "factura_seq");

    const failure = await attempt(tx, inner => insertSaleAtomic(venta(user, art.id, 5), inner));
    expect(errorInfo(failure)).toMatchObject({ code: "STOCK_INSUFFICIENT", params: { nombre: art.nombre } });
    expect(await seqValue(tx, "factura_seq")).toBe(before);
  }));

  it("sums repeated materials so two lines cannot together exceed the stock", () => withRollback(async tx => {
    const user = await usuario(tx);
    const art = await articulo(tx, "3");
    const before = await seqValue(tx, "factura_seq");
    const sale = venta(user, art.id, 2);
    sale.items.push({ ...sale.items[0] });

    expect(await attempt(tx, inner => insertSaleAtomic(sale, inner))).toBeInstanceOf(Error);
    expect(await seqValue(tx, "factura_seq")).toBe(before);
  }));

  it("a valid sale still gets the next number and deducts stock", () => withRollback(async tx => {
    await alignSequences(tx);
    const user = await usuario(tx);
    const art = await articulo(tx, "10");
    const before = await seqValue(tx, "factura_seq");

    const id = await insertSaleAtomic(venta(user, art.id, 4), tx);
    expect(await seqValue(tx, "factura_seq")).toBe(before + 1);
    const [row] = await tx.select().from(schema.inventoryItems).where(eq(schema.inventoryItems.id, art.id));
    expect(Number(row.cantidad)).toBe(6);
    expect(id).toBeTruthy();
  }));

  it("a proforma takes a PF number, no stock check, and converting without stock keeps the F number free", () => withRollback(async tx => {
    await alignSequences(tx);
    const user = await usuario(tx);
    const art = await articulo(tx, "2");
    const proId = await insertSaleAtomic(venta(user, art.id, 5, "proforma"), tx);
    const invBefore = await seqValue(tx, "factura_seq");

    const failure = await attempt(tx, inner => convertProformaToSale(proId, user, inner));
    expect(errorInfo(failure)).toMatchObject({ code: "STOCK_INSUFFICIENT", params: { nombre: art.nombre } });
    expect(await seqValue(tx, "factura_seq")).toBe(invBefore);
  }));
});
