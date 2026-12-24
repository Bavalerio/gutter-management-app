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
import {
  createAdelanto,
  updateAdelanto,
  deleteAdelanto,
  fetchAdelantosSemana,
  AdelantoNoEncontradoError,
  EmpleadoNoEncontradoError,
  MonedaNoCoincideError,
  CATEGORIA_ADELANTO,
} from "./adelantos-queries";
import { calcularSalarioSemana, totalAdelantosPorEmpleado, totalesNetosPorMoneda } from "./calculos";

const MISSING_ID = "00000000-0000-0000-0000-000000000000";

async function crearEmpleado(
  tx: DbExecutor,
  overrides: Partial<typeof schema.personal.$inferInsert> = {},
) {
  const [row] = await tx.insert(schema.personal).values({
    nombre: `Test Adelanto ${crypto.randomUUID().slice(0, 8)}`,
    puesto: "Instalador",
    salario: "300000",
    moneda: "CRC",
    pais: "CR",
    ...overrides,
  }).returning();
  return row;
}

async function ledgerRowsFor(tx: DbExecutor, adelantoId: string) {
  return tx.select().from(schema.finanzas).where(eq(schema.finanzas.adelanto_id, adelantoId));
}

describe.skipIf(!isLocalDatabase())("adelantos-queries (local Postgres)", () => {
  afterAll(closeDb);

  describe("createAdelanto", () => {
    it("inserts the advance and a linked egreso in finanzas", () => withRollback(async tx => {
      const emp = await crearEmpleado(tx);

      const adelanto = await createAdelanto(
        { personal_id: emp.id, monto: 50_000, fecha: "2026-12-21", nota: "Emergencia médica" },
        tx,
      );

      expect(adelanto).toMatchObject({
        personal_id: emp.id,
        monto: 50_000,
        moneda: "CRC",
        pais: "CR",
        fecha: "2026-12-21",
        nota: "Emergencia médica",
        created_by: null,
      });
      expect(typeof adelanto.id).toBe("string");
      expect(typeof adelanto.created_at).toBe("string");

      const ledger = await ledgerRowsFor(tx, adelanto.id);
      expect(ledger).toHaveLength(1);
      expect(ledger[0]).toMatchObject({
        id: adelanto.finanzas_id,
        tipo: "egreso",
        monto: "50000.00",
        categoria: CATEGORIA_ADELANTO,
        fecha: "2026-12-21",
        moneda: "CRC",
        pais: "CR",
        adelanto_id: adelanto.id,
      });
      expect(ledger[0].descripcion).toBe(`${CATEGORIA_ADELANTO}: ${emp.nombre}`);
      expect(ledger[0].descripcion).not.toContain("Emergencia"); // private nota never reaches finanzas
    }));

    it("derives moneda/pais from the employee and fecha defaults to today", () => withRollback(async tx => {
      const emp = await crearEmpleado(tx, { moneda: "USD", pais: "PA", salario: "600" });

      const adelanto = await createAdelanto({ personal_id: emp.id, monto: 75.5 }, tx);

      expect(adelanto.moneda).toBe("USD");
      expect(adelanto.pais).toBe("PA");
      expect(adelanto.monto).toBe(75.5);
      expect(adelanto.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const [ledger] = await ledgerRowsFor(tx, adelanto.id);
      expect(ledger).toMatchObject({ moneda: "USD", pais: "PA", fecha: adelanto.fecha, monto: "75.50" });
    }));

    it("accepts moneda/pais when they match the employee's", () => withRollback(async tx => {
      const emp = await crearEmpleado(tx, { moneda: "USD", pais: "PA" });
      const a = await createAdelanto({ personal_id: emp.id, monto: 10, moneda: "USD", pais: "PA" }, tx);
      expect(a).toMatchObject({ moneda: "USD", pais: "PA" });
    }));

    it("rejects a moneda different from the employee's and writes nothing", () => withRollback(async tx => {
      const emp = await crearEmpleado(tx, { moneda: "CRC", pais: "CR" });
      await expect(createAdelanto({ personal_id: emp.id, monto: 50_000, moneda: "USD" }, tx))
        .rejects.toBeInstanceOf(MonedaNoCoincideError);
      const rows = await tx.select().from(schema.adelantosSalario).where(eq(schema.adelantosSalario.personal_id, emp.id));
      expect(rows).toHaveLength(0);
    }));

    it("rejects a pais different from the employee's", () => withRollback(async tx => {
      const emp = await crearEmpleado(tx, { moneda: "CRC", pais: "CR" });
      await expect(createAdelanto({ personal_id: emp.id, monto: 1, pais: "PA" }, tx))
        .rejects.toBeInstanceOf(MonedaNoCoincideError);
    }));

    it("throws EmpleadoNoEncontradoError for an unknown employee and writes nothing", () => withRollback(async tx => {
      await expect(createAdelanto({ personal_id: MISSING_ID, monto: 1000 }, tx))
        .rejects.toBeInstanceOf(EmpleadoNoEncontradoError);
      const rows = await tx.select().from(schema.adelantosSalario).where(eq(schema.adelantosSalario.personal_id, MISSING_ID));
      expect(rows).toHaveLength(0);
    }));

    it("is rejected by the DB check constraint when monto <= 0 (defense in depth)", () => withRollback(async tx => {
      const emp = await crearEmpleado(tx);
      await expect(createAdelanto({ personal_id: emp.id, monto: 0 }, tx)).rejects.toThrow();
    }));
  });

  describe("fetchAdelantosSemana", () => {
    it("returns only advances within [weekStart, weekEnd] for the given employees", () => withRollback(async tx => {
      const a = await crearEmpleado(tx);
      const b = await crearEmpleado(tx);
      const weekStart = "2026-12-21"; // Monday
      const weekEnd = "2026-12-26";   // Saturday

      await createAdelanto({ personal_id: a.id, monto: 1, fecha: "2026-12-20" }, tx); // Sunday before
      const lunes  = await createAdelanto({ personal_id: a.id, monto: 2, fecha: "2026-12-21" }, tx);
      const sabado = await createAdelanto({ personal_id: a.id, monto: 3, fecha: "2026-12-26" }, tx);
      await createAdelanto({ personal_id: a.id, monto: 4, fecha: "2026-12-27" }, tx); // Sunday after
      const deB    = await createAdelanto({ personal_id: b.id, monto: 5, fecha: "2026-12-23" }, tx);

      const soloA = await fetchAdelantosSemana([a.id], weekStart, weekEnd, tx);
      expect(soloA.map(x => x.id)).toEqual([lunes.id, sabado.id]); // ordered by fecha
      expect(soloA[0].finanzas_id).toBe(lunes.finanzas_id);

      const ambos = await fetchAdelantosSemana([a.id, b.id], weekStart, weekEnd, tx);
      expect(ambos.map(x => x.id).sort()).toEqual([lunes.id, sabado.id, deB.id].sort());
    }));

    it("returns [] for an empty employee list", () => withRollback(async tx => {
      const a = await crearEmpleado(tx);
      await createAdelanto({ personal_id: a.id, monto: 2, fecha: "2026-12-21" }, tx);
      expect(await fetchAdelantosSemana([], "2026-12-21", "2026-12-26", tx)).toEqual([]);
    }));

    it("returns advances for all employees when personalIds is undefined", () => withRollback(async tx => {
      const a = await crearEmpleado(tx);
      const b = await crearEmpleado(tx);
      // Far-future week so pre-existing local data cannot interfere
      const x = await createAdelanto({ personal_id: a.id, monto: 2, fecha: "2099-01-05" }, tx);
      const y = await createAdelanto({ personal_id: b.id, monto: 3, fecha: "2099-01-10" }, tx);
      const all = await fetchAdelantosSemana(undefined, "2099-01-05", "2099-01-10", tx);
      expect(all.map(r => r.id).sort()).toEqual([x.id, y.id].sort());
    }));
  });

  describe("updateAdelanto", () => {
    it("updates the advance and keeps the linked finanzas row in sync", () => withRollback(async tx => {
      const emp = await crearEmpleado(tx);
      const created = await createAdelanto({ personal_id: emp.id, monto: 10_000, fecha: "2026-12-21" }, tx);

      const updated = await updateAdelanto(
        created.id,
        { monto: 12_500.25, fecha: "2026-12-22", nota: "corregido" },
        tx,
      );

      expect(updated).toMatchObject({
        id: created.id, monto: 12_500.25, fecha: "2026-12-22", moneda: "CRC", pais: "CR", nota: "corregido",
        finanzas_id: created.finanzas_id,
      });
      const ledger = await ledgerRowsFor(tx, created.id);
      expect(ledger).toHaveLength(1);
      expect(ledger[0]).toMatchObject({
        id: created.finanzas_id, monto: "12500.25", fecha: "2026-12-22", moneda: "CRC", pais: "CR", tipo: "egreso",
      });
      expect(ledger[0].descripcion).toBe(`${CATEGORIA_ADELANTO}: ${emp.nombre}`);
    }));

    it("partial update leaves other fields untouched", () => withRollback(async tx => {
      const emp = await crearEmpleado(tx);
      const created = await createAdelanto({ personal_id: emp.id, monto: 10_000, fecha: "2026-12-21", nota: "n" }, tx);
      const updated = await updateAdelanto(created.id, { monto: 9_000 }, tx);
      expect(updated).toMatchObject({ monto: 9_000, fecha: "2026-12-21", nota: "n", moneda: "CRC" });
      const [ledger] = await ledgerRowsFor(tx, created.id);
      expect(ledger).toMatchObject({ monto: "9000.00", fecha: "2026-12-21" });
    }));

    it("can clear the nota with null", () => withRollback(async tx => {
      const emp = await crearEmpleado(tx);
      const created = await createAdelanto({ personal_id: emp.id, monto: 1, fecha: "2026-12-21", nota: "x" }, tx);
      expect((await updateAdelanto(created.id, { nota: null }, tx)).nota).toBeNull();
    }));

    it("recreates the ledger row if it was removed out-of-band", () => withRollback(async tx => {
      const emp = await crearEmpleado(tx);
      const created = await createAdelanto({ personal_id: emp.id, monto: 1_000, fecha: "2026-12-21" }, tx);
      await tx.delete(schema.finanzas).where(eq(schema.finanzas.adelanto_id, created.id));

      const updated = await updateAdelanto(created.id, { monto: 2_000 }, tx);
      const ledger = await ledgerRowsFor(tx, created.id);
      expect(ledger).toHaveLength(1);
      expect(ledger[0].monto).toBe("2000.00");
      expect(updated.finanzas_id).toBe(ledger[0].id);
    }));

    it("employee currency changes after an advance: the advance keeps its original currency and buckets stay correct",
      () => withRollback(async tx => {
        const emp = await crearEmpleado(tx, { moneda: "CRC", pais: "CR", salario: "300000" });
        const viejo = await createAdelanto({ personal_id: emp.id, monto: 50_000, fecha: "2026-12-21" }, tx);

        // Employee moves to Panama / USD mid-week.
        await tx.update(schema.personal)
          .set({ moneda: "USD", pais: "PA", salario: "600" })
          .where(eq(schema.personal.id, emp.id));

        // Editing the old advance does not re-derive its currency.
        await updateAdelanto(viejo.id, { monto: 45_000 }, tx);
        const nuevo = await createAdelanto({ personal_id: emp.id, monto: 100, fecha: "2026-12-23" }, tx);

        const semana = await fetchAdelantosSemana([emp.id], "2026-12-21", "2026-12-26", tx);
        expect(semana.map(a => [a.moneda, a.pais, a.monto])).toEqual([["CRC", "CR", 45_000], ["USD", "PA", 100]]);
        const [ledgerViejo] = await ledgerRowsFor(tx, viejo.id);
        expect(ledgerViejo).toMatchObject({ moneda: "CRC", pais: "CR", monto: "45000.00" });
        expect(nuevo.moneda).toBe("USD");

        const resumen = calcularSalarioSemana({
          salarioBase: 600, moneda: "USD", valorTotalAsistencia: 6,
          adelantos: totalAdelantosPorEmpleado(semana)[emp.id],
        });
        expect(resumen).toMatchObject({ neto: 500, adelantosOtraMoneda: { CRC: 45_000, USD: 0 } });
        const totales = totalesNetosPorMoneda([resumen]);
        expect(totales.USD).toMatchObject({ neto: 500, adelantos: 100, total: 600 });
        // The ₡ advance keeps its currency and appears in the CRC bucket even with no CRC employee.
        expect(totales.CRC).toMatchObject({ empleados: 0, adelantos: 45_000, adelantosOtraMoneda: 45_000, neto: 0, total: 45_000 });
      }));

    it("throws AdelantoNoEncontradoError for an unknown id", () => withRollback(async tx => {
      await expect(updateAdelanto(MISSING_ID, { monto: 1 }, tx)).rejects.toBeInstanceOf(AdelantoNoEncontradoError);
    }));
  });

  describe("deleteAdelanto", () => {
    it("deletes the advance and cascades to its finanzas row", () => withRollback(async tx => {
      const emp = await crearEmpleado(tx);
      const created = await createAdelanto({ personal_id: emp.id, monto: 1_000, fecha: "2026-12-21" }, tx);
      expect(await ledgerRowsFor(tx, created.id)).toHaveLength(1);

      expect(await deleteAdelanto(created.id, tx)).toBe(true);

      const remaining = await tx.select().from(schema.adelantosSalario).where(eq(schema.adelantosSalario.id, created.id));
      expect(remaining).toHaveLength(0);
      const ledgerById = await tx.select().from(schema.finanzas).where(eq(schema.finanzas.id, created.finanzas_id!));
      expect(ledgerById).toHaveLength(0);
    }));

    it("returns false when the advance does not exist", () => withRollback(async tx => {
      expect(await deleteAdelanto(MISSING_ID, tx)).toBe(false);
    }));

    it("hard-deleting the employee cascades to advances and their ledger rows", () => withRollback(async tx => {
      const emp = await crearEmpleado(tx);
      const created = await createAdelanto({ personal_id: emp.id, monto: 1_000, fecha: "2026-12-21" }, tx);
      await tx.delete(schema.personal).where(eq(schema.personal.id, emp.id));
      const ledgerById = await tx.select().from(schema.finanzas).where(eq(schema.finanzas.id, created.finanzas_id!));
      expect(ledgerById).toHaveLength(0);
    }));
  });
});
