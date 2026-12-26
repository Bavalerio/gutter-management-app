// @vitest-environment node
/**
 * Business dates against the real local Postgres (rolled back, skipped elsewhere).
 * Postgres and the app run on UTC; a record's date must be the local date of ITS country
 * (CR = UTC-6, PA = UTC-5), and the year in a document number the local year.
 *
 * `now()` cannot be faked inside a transaction, so SQL functions are checked with an explicit
 * instant (business_today(pais, at)) and the sale/void/convert functions against business_today(pais).
 * App-side defaults run with a fixed JavaScript clock.
 */
import { describe, it, expect, afterAll, afterEach, vi } from "vitest";
import { eq, sql } from "drizzle-orm";
import { schema } from "@/db";
import type { DbExecutor } from "@/db/executor";
import { isLocalDatabase, withRollback, closeDb } from "@/__tests__/helpers/db";
import { insertSaleAtomic, convertProformaToSale } from "@/modules/sales/queries";
import { insertTransaction } from "@/modules/finance/queries";
import { createContrato } from "@/modules/contratos/queries";
import { createAdelanto } from "@/modules/personal/adelantos-queries";

async function usuario(tx: DbExecutor) {
  const [row] = await tx.select({ id: schema.profiles.id }).from(schema.profiles).limit(1);
  if (!row) throw new Error("Local database has no profile; run the seed first");
  return row.id;
}

const scalar = async <T>(tx: DbExecutor, query: ReturnType<typeof sql>): Promise<T> => {
  const rows = await tx.execute(query);
  return Object.values(rows[0] as Record<string, T>)[0];
};

async function alignSequences(tx: DbExecutor) {
  await tx.execute(sql`
    SELECT setval('public.factura_seq', GREATEST((SELECT COALESCE(MAX(substring(numero_factura FROM '[0-9]+$')::int), 0) FROM public.ventas WHERE numero_factura LIKE 'F-%'), (SELECT last_value FROM public.factura_seq))),
           setval('public.proforma_seq', GREATEST((SELECT COALESCE(MAX(substring(numero_factura FROM '[0-9]+$')::int), 0) FROM public.ventas WHERE numero_factura LIKE 'PF-%'), (SELECT last_value FROM public.proforma_seq)))
  `);
}

const venta = (user: string, pais: "CR" | "PA", over: Record<string, unknown> = {}) => ({
  subtotal: 5000, total: 5000, moneda: pais === "PA" ? "USD" as const : "CRC" as const, pais,
  created_by: user,
  items: [{ item_type: "servicio" as const, descripcion: "Instalación", cantidad: 1, precio_unitario: 5000 }],
  ...over,
});

describe.skipIf(!isLocalDatabase())("business dates (local Postgres)", () => {
  afterAll(closeDb);
  afterEach(() => vi.useRealTimers());

  describe("SQL helpers with a fixed instant", () => {
    it("business_today follows each country's calendar", () => withRollback(async tx => {
      const today = (pais: string, at: string) =>
        scalar<string>(tx, sql`SELECT to_char(public.business_today(${pais}, ${at}::timestamptz), 'YYYY-MM-DD')`);

      expect(await today("CR", "2026-12-25T23:59:00Z")).toBe("2026-12-25");
      expect(await today("CR", "2026-12-26T00:01:00Z")).toBe("2026-12-25"); // 18:01 on the 25th in CR
      expect(await today("PA", "2026-12-26T00:01:00Z")).toBe("2026-12-25");
      expect(await today("PA", "2026-12-26T05:30:00Z")).toBe("2026-12-26"); // PA already changed day...
      expect(await today("CR", "2026-12-26T05:30:00Z")).toBe("2026-12-25"); // ...CR has not
    }));

    it("business_year keeps the old year on 31/12 evening", () => withRollback(async tx => {
      const year = (pais: string, at: string) => scalar<number>(tx, sql`SELECT public.business_year(${pais}, ${at}::timestamptz)`);
      expect(await year("CR", "2027-01-01T00:30:00Z")).toBe(2026);
      expect(await year("PA", "2027-01-01T00:30:00Z")).toBe(2026);
      expect(await year("PA", "2027-01-01T05:30:00Z")).toBe(2027);
      expect(await year("CR", "2027-01-01T05:30:00Z")).toBe(2026);
    }));

    it("the TypeScript and SQL implementations agree", () => withRollback(async tx => {
      const { todayIn } = await import("@/lib/business-date");
      for (const at of ["2026-12-25T23:59:00Z", "2026-12-26T00:01:00Z", "2026-12-26T05:30:00Z", "2027-01-01T00:30:00Z", "2027-01-01T05:30:00Z"]) {
        for (const pais of ["CR", "PA"]) {
          const sqlDate = await scalar<string>(tx, sql`SELECT to_char(public.business_today(${pais}, ${at}::timestamptz), 'YYYY-MM-DD')`);
          expect(sqlDate, `${pais} ${at}`).toBe(todayIn(pais, new Date(at)));
        }
      }
    }));
  });

  describe("sales", () => {
    it("a sale and its ledger income take the local date of the sale's country", () => withRollback(async tx => {
      await alignSequences(tx);
      const user = await usuario(tx);
      for (const pais of ["CR", "PA"] as const) {
        const id = await insertSaleAtomic(venta(user, pais), tx);
        const expected = await scalar<string>(tx, sql`SELECT to_char(public.business_today(${pais}), 'YYYY-MM-DD')`);
        const [v] = await tx.select().from(schema.ventas).where(eq(schema.ventas.id, id));
        const [f] = await tx.select().from(schema.finanzas).where(eq(schema.finanzas.venta_id, id));
        expect(v.fecha, `venta ${pais}`).toBe(expected);
        expect(f.fecha, `ingreso ${pais}`).toBe(expected);
      }
    }));

    it("document numbers use the local year; both generator overloads work", () => withRollback(async tx => {
      const year = await scalar<number>(tx, sql`SELECT public.business_year('CR')`);
      const paYear = await scalar<number>(tx, sql`SELECT public.business_year('PA')`);
      expect(await scalar<string>(tx, sql`SELECT public.generate_invoice_number('PA')`)).toContain(`F-${paYear}-`);
      expect(await scalar<string>(tx, sql`SELECT public.generate_invoice_number()`)).toContain(`F-${year}-`);
      expect(await scalar<string>(tx, sql`SELECT public.generate_proforma_number()`)).toContain(`PF-${year}-`);
    }));

    it("voiding dates the reversing expense with the local date", () => withRollback(async tx => {
      await alignSequences(tx);
      const user = await usuario(tx);
      const id = await insertSaleAtomic(venta(user, "PA"), tx);
      await tx.execute(sql`SELECT public.void_sale(${id}::uuid, ${user}::text, 'prueba')`);
      const expected = await scalar<string>(tx, sql`SELECT to_char(public.business_today('PA'), 'YYYY-MM-DD')`);
      const rows = await tx.select().from(schema.finanzas).where(eq(schema.finanzas.venta_id, id));
      const reverso = rows.find(r => r.categoria === "anulacion")!;
      expect(reverso.fecha).toBe(expected);
    }));

    it("converting a proforma dates the invoice and its income with the local date", () => withRollback(async tx => {
      await alignSequences(tx);
      const user = await usuario(tx);
      const id = await insertSaleAtomic(venta(user, "CR", { tipo: "proforma" }), tx);
      await convertProformaToSale(id, user, tx);
      const expected = await scalar<string>(tx, sql`SELECT to_char(public.business_today('CR'), 'YYYY-MM-DD')`);
      const [v] = await tx.select().from(schema.ventas).where(eq(schema.ventas.id, id));
      const [f] = await tx.select().from(schema.finanzas).where(eq(schema.finanzas.venta_id, id));
      expect(v.fecha).toBe(expected);
      expect(f.fecha).toBe(expected);
    }));

    it("direct inserts without a date get the Costa Rica date instead of the UTC one", () => withRollback(async tx => {
      await alignSequences(tx);
      const [row] = await tx.execute(sql`
        INSERT INTO public.finanzas (tipo, monto, descripcion, moneda, pais)
        VALUES ('egreso', 1, 'default-date', 'CRC', 'CR') RETURNING to_char(fecha, 'YYYY-MM-DD') AS f
      `) as unknown as { f: string }[];
      expect(row.f).toBe(await scalar<string>(tx, sql`SELECT to_char(public.business_today('CR'), 'YYYY-MM-DD')`));
    }));
  });

  describe("application defaults with a fixed clock", () => {
    it("ledger entries without a date use the local date of their country", () => withRollback(async tx => {
      const user = await usuario(tx);
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-26T05:30:00Z")); // 26/12 in Panama, still 25/12 in Costa Rica

      const input = { tipo: "egreso" as const, monto: 10, descripcion: "t", moneda: "CRC" as const, created_by: user };
      expect((await insertTransaction({ ...input, pais: "CR" }, tx)).fecha).toBe("2026-12-25");
      expect((await insertTransaction({ ...input, pais: "PA", moneda: "USD" }, tx)).fecha).toBe("2026-12-26");
    }));

    it("an advance without a date takes the employee's country date, in the ledger too", () => withRollback(async tx => {
      const user = await usuario(tx);
      const [cr] = await tx.insert(schema.personal).values({ nombre: "Adelanto CR", puesto: "x", salario: "1", moneda: "CRC", pais: "CR" }).returning();
      const [pa] = await tx.insert(schema.personal).values({ nombre: "Adelanto PA", puesto: "x", salario: "1", moneda: "USD", pais: "PA" }).returning();
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-26T05:30:00Z"));

      const a = await createAdelanto({ personal_id: cr.id, monto: 10, created_by: user }, tx);
      const b = await createAdelanto({ personal_id: pa.id, monto: 10, created_by: user }, tx);
      expect(a.fecha).toBe("2026-12-25");
      expect(b.fecha).toBe("2026-12-26");
      expect((await tx.select().from(schema.finanzas).where(eq(schema.finanzas.adelanto_id, a.id)))[0].fecha).toBe("2026-12-25");
    }));

    it("contract numbers use the local year on 31/12 evening", () => withRollback(async tx => {
      const user = await usuario(tx);
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2027-01-01T00:30:00Z")); // 31/12/2026 18:30 in Costa Rica

      const c = await createContrato({ cliente_nombre: "t", descripcion: "t", monto: 1, moneda: "CRC", pais: "CR", created_by: user }, tx);
      expect(c.numero).toMatch(/^C-2026-\d{3}$/);
    }));
  });
});
