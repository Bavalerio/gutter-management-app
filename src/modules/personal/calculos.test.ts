import { describe, it, expect } from "vitest";
import * as calculos from "./calculos";
import {
  DIAS_LABORALES_SEMANA,
  MonedaNoSoportadaError,
  calcularSalarioBruto,
  calcularSalarioSemana,
  calcularNominaSemana,
  totalAdelantosPorEmpleado,
  totalesNetosPorMoneda,
  sumarPorMoneda,
} from "./calculos";

describe("public surface", () => {
  it("does not export the currency-unaware calcularSalarioNeto", () => {
    expect(calculos).not.toHaveProperty("calcularSalarioNeto");
  });
});

describe("calcularSalarioBruto", () => {
  it("pays the full weekly salary for a full Mon–Sat week", () => {
    expect(DIAS_LABORALES_SEMANA).toBe(6);
    expect(calcularSalarioBruto(300_000, 6)).toBe(300_000);
  });

  it("prorates partial attendance (half days included)", () => {
    expect(calcularSalarioBruto(300_000, 4.5)).toBe(225_000);
    expect(calcularSalarioBruto(300_000, 0)).toBe(0);
  });

  it("rounds to cents to avoid floating point noise", () => {
    // 100000 * 5.5 / 6 = 91666.666…
    expect(calcularSalarioBruto(100_000, 5.5)).toBe(91_666.67);
  });
});

describe("sumarPorMoneda", () => {
  it("sums amounts into CRC/USD buckets, always returning both keys", () => {
    const totals = sumarPorMoneda(
      [
        { moneda: "CRC", monto: 100_000 },
        { moneda: "USD", monto: 50.25 },
        { moneda: "CRC", monto: 25_000 },
      ],
      item => item.monto,
    );
    expect(totals).toEqual({ CRC: 125_000, USD: 50.25 });
  });

  it("returns zeros for an empty list", () => {
    expect(sumarPorMoneda([], () => 1)).toEqual({ CRC: 0, USD: 0 });
  });

  it("avoids floating point drift", () => {
    expect(sumarPorMoneda([{ moneda: "CRC", m: 0.1 }, { moneda: "CRC", m: 0.2 }], x => x.m).CRC).toBe(0.3);
  });

  it("throws MonedaNoSoportadaError instead of silently bucketing an unknown currency", () => {
    expect(() => sumarPorMoneda([{ moneda: "EUR" }], () => 1)).toThrow(MonedaNoSoportadaError);
  });
});

describe("totalAdelantosPorEmpleado", () => {
  it("groups advance totals by personal_id AND currency", () => {
    const totals = totalAdelantosPorEmpleado([
      { personal_id: "a", monto: 10_000, moneda: "CRC" },
      { personal_id: "b", monto: 5_000, moneda: "CRC" },
      { personal_id: "a", monto: 2_500, moneda: "CRC" },
      { personal_id: "a", monto: 20, moneda: "USD" },
    ]);
    expect(totals).toEqual({ a: { CRC: 12_500, USD: 20 }, b: { CRC: 5_000, USD: 0 } });
  });

  it("returns an empty map for no advances", () => {
    expect(totalAdelantosPorEmpleado([])).toEqual({});
  });

  it("throws on an unsupported advance currency", () => {
    expect(() => totalAdelantosPorEmpleado([{ personal_id: "a", monto: 1, moneda: "EUR" }])).toThrow(MonedaNoSoportadaError);
  });
});

describe("calcularSalarioSemana", () => {
  const semana = (salarioBase: number, valorTotalAsistencia: number, adelantos?: { CRC?: number; USD?: number }, moneda = "CRC") =>
    calcularSalarioSemana({ salarioBase, moneda, valorTotalAsistencia, adelantos });

  it("full week, no advances", () => {
    expect(semana(300_000, 6)).toEqual({
      moneda: "CRC", bruto: 300_000, adelantos: 0, neto: 300_000, negativo: false, adelantosOtraMoneda: { CRC: 0, USD: 0 },
    });
  });

  it("prorates partial attendance", () => {
    expect(semana(300_000, 3).neto).toBe(150_000);
  });

  it("subtracts multiple same-currency advances", () => {
    const adelantos = totalAdelantosPorEmpleado([
      { personal_id: "a", monto: 20_000, moneda: "CRC" },
      { personal_id: "a", monto: 15_000.5, moneda: "CRC" },
      { personal_id: "a", monto: 4_999.5, moneda: "CRC" },
    ]).a;
    expect(semana(300_000, 6, adelantos)).toMatchObject({ bruto: 300_000, adelantos: 40_000, neto: 260_000 });
  });

  it("returns exactly zero (not negative) when advances equal gross pay", () => {
    expect(semana(300_000, 3, { CRC: 150_000 })).toMatchObject({ neto: 0, negativo: false });
  });

  it("allows and flags a negative net (advances exceed gross); no clamping", () => {
    expect(semana(300_000, 1, { CRC: 80_000 })).toMatchObject({ neto: -30_000, negativo: true });
    expect(semana(300_000, 0, { CRC: 10_000 })).toMatchObject({ neto: -10_000, negativo: true });
  });

  it("rounds the net result to cents", () => {
    expect(semana(0.3, 6, { CRC: 0.1 }).neto).toBe(0.2);
  });

  it("does NOT subtract an advance recorded in a different currency; reports it separately", () => {
    // Employee is paid in USD now, but has a ₡ advance recorded before their currency changed.
    expect(semana(600, 6, { CRC: 50_000, USD: 100 }, "USD")).toEqual({
      moneda: "USD", bruto: 600, adelantos: 100, neto: 500, negativo: false, adelantosOtraMoneda: { CRC: 50_000, USD: 0 },
    });
  });

  it("throws for an unsupported salary currency", () => {
    expect(() => semana(1, 6, undefined, "EUR")).toThrow(MonedaNoSoportadaError);
  });
});

describe("totalesNetosPorMoneda", () => {
  const s = (salarioBase: number, moneda: string, valor: number, adelantos?: { CRC?: number; USD?: number }) =>
    calcularSalarioSemana({ salarioBase, moneda, valorTotalAsistencia: valor, adelantos });

  it("aggregates gross, advances, net and total per currency", () => {
    const totales = totalesNetosPorMoneda([
      s(300_000, "CRC", 6, { CRC: 50_000 }),
      s(240_000, "CRC", 3),
      s(600, "USD", 6, { USD: 100 }),
    ]);
    expect(totales).toEqual({
      CRC: { moneda: "CRC", empleados: 2, bruto: 420_000, adelantos: 50_000, adelantosOtraMoneda: 0, neto: 370_000, total: 420_000, negativo: false },
      USD: { moneda: "USD", empleados: 1, bruto: 600, adelantos: 100, adelantosOtraMoneda: 0, neto: 500, total: 600, negativo: false },
    });
  });

  it("an employee's ONLY advance is in another currency: it is reported in that currency's bucket, never dropped", () => {
    // Single employee, paid in USD, whose only advance is ₡50,000 (recorded before the switch).
    // No employee is paid in CRC, yet the CRC bucket must exist.
    const totales = totalesNetosPorMoneda([s(600, "USD", 6, { CRC: 50_000 })]);
    expect(totales.USD).toMatchObject({ empleados: 1, bruto: 600, adelantos: 0, neto: 600, total: 600 });
    expect(totales.CRC).toEqual({
      moneda: "CRC", empleados: 0, bruto: 0, adelantos: 50_000, adelantosOtraMoneda: 50_000, neto: 0, total: 50_000, negativo: false,
    });
  });

  it("a stray advance does NOT reduce the net owed to employees paid in that currency", () => {
    const totales = totalesNetosPorMoneda([
      s(600, "USD", 6, { CRC: 50_000 }),        // switched CRC → USD, old ₡ advance
      s(300_000, "CRC", 6, { CRC: 10_000 }),    // regular CRC employee
    ]);
    // CRC net = what CRC employees are still owed: 300,000 − 10,000 (not − 50,000 too).
    expect(totales.CRC).toMatchObject({
      empleados: 1, bruto: 300_000, adelantos: 60_000, adelantosOtraMoneda: 50_000, neto: 290_000, total: 350_000,
    });
    expect(totales.USD).toMatchObject({ neto: 600, total: 600 });
  });

  it("every advance amount is accounted for exactly once: Σ total = Σ bruto + Σ stray advances", () => {
    const salarios = [s(600, "USD", 6, { CRC: 50_000, USD: 100 }), s(300_000, "CRC", 6, { CRC: 10_000, USD: 20 })];
    const t = totalesNetosPorMoneda(salarios);
    expect(t.CRC!.total).toBe(300_000 + 50_000);
    expect(t.USD!.total).toBe(600 + 20);
    expect(t.CRC!.neto + t.CRC!.adelantos).toBe(t.CRC!.total);
  });

  it("surfaces a negative bucket net in the data", () => {
    const totales = totalesNetosPorMoneda([s(300_000, "CRC", 1, { CRC: 80_000 })]);
    expect(totales.CRC).toMatchObject({ neto: -30_000, negativo: true, total: 50_000 });
  });

  it("omits currencies with no employees and no advances", () => {
    expect(totalesNetosPorMoneda([s(300_000, "CRC", 6)])).not.toHaveProperty("USD");
    expect(totalesNetosPorMoneda([])).toEqual({});
  });

  it("keeps a currency with employees even when all its figures are zero", () => {
    expect(totalesNetosPorMoneda([s(300_000, "CRC", 0)]).CRC).toMatchObject({ empleados: 1, neto: 0, total: 0 });
  });
});

describe("calcularNominaSemana (weekly report)", () => {
  it("matches the per-employee + bucket math the Personal page uses", () => {
    const empleados = [
      { id: "a", salario: 300_000, moneda: "CRC" },
      { id: "b", salario: 600, moneda: "USD" },
      { id: "c", salario: 240_000, moneda: "CRC" },
    ];
    const asistencia: Record<string, number> = { a: 6, b: 5, c: 3 };
    const adelantos = [
      { personal_id: "a", monto: 50_000, moneda: "CRC" },
      { personal_id: "b", monto: 100, moneda: "USD" },
      { personal_id: "b", monto: 10_000, moneda: "CRC" }, // recorded before b switched to USD
      { personal_id: "zzz", monto: 999, moneda: "CRC" },  // not in the payroll list: ignored
    ];

    const { porEmpleado, totales } = calcularNominaSemana(empleados, id => asistencia[id] ?? 0, adelantos);

    expect(porEmpleado.a).toMatchObject({ bruto: 300_000, adelantos: 50_000, neto: 250_000 });
    expect(porEmpleado.b).toMatchObject({ bruto: 500, adelantos: 100, neto: 400, adelantosOtraMoneda: { CRC: 10_000, USD: 0 } });
    expect(porEmpleado.c).toMatchObject({ bruto: 120_000, adelantos: 0, neto: 120_000 });
    expect(totales.CRC).toMatchObject({ bruto: 420_000, adelantos: 60_000, adelantosOtraMoneda: 10_000, neto: 370_000, total: 430_000 });
    expect(totales.USD).toMatchObject({ bruto: 500, adelantos: 100, neto: 400, total: 500 });
    expect(porEmpleado).not.toHaveProperty("zzz");
  });

  it("returns empty totals for an empty payroll", () => {
    expect(calcularNominaSemana([], () => 0, [])).toEqual({ porEmpleado: {}, totales: {} });
  });
});
