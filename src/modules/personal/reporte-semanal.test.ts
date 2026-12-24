import { describe, it, expect } from "vitest";
import { calcularNominaSemana } from "./calculos";
import { resumenReporteSemanal } from "./reporte-semanal";

const FULL_WEEK = () => 6;

describe("resumenReporteSemanal", () => {
  it("full week + same-currency advance: net + advances = payroll cost, and the balance uses the cost", () => {
    // ₡300,000 weekly salary, full attendance, ₡100,000 advanced mid-week.
    const { totales } = calcularNominaSemana(
      [{ id: "a", salario: 300_000, moneda: "CRC" }],
      FULL_WEEK,
      [{ personal_id: "a", monto: 100_000, moneda: "CRC" }],
    );

    const r = resumenReporteSemanal(totales, { CRC: 1_000_000 });

    expect(r.CRC).toEqual({
      ventas: 1_000_000,
      neto: 200_000,
      adelantos: 100_000,
      adelantosOtraMoneda: 0,
      costoPlanilla: 300_000,          // 200,000 + 100,000: the advance is NOT lost
      balance: 700_000,                // 1,000,000 − 300,000 (not − 200,000)
      netoNegativo: false,
    });
    expect(r.CRC.neto + r.CRC.adelantos).toBe(r.CRC.costoPlanilla);
  });

  it("cross-currency stray advance: included in its own currency's cost and balance, never dropped", () => {
    // "b" is now paid in USD but has a ₡50,000 advance recorded before the switch.
    // No employee is paid in CRC, yet the ₡50,000 must reach the CRC cost/balance.
    const { totales } = calcularNominaSemana(
      [{ id: "b", salario: 600, moneda: "USD" }],
      FULL_WEEK,
      [{ personal_id: "b", monto: 50_000, moneda: "CRC" }],
    );

    const r = resumenReporteSemanal(totales, { CRC: 400_000, USD: 1_000 });

    expect(r.CRC).toMatchObject({
      neto: 0, adelantos: 50_000, adelantosOtraMoneda: 50_000, costoPlanilla: 50_000, balance: 350_000,
    });
    expect(r.USD).toMatchObject({
      neto: 600, adelantos: 0, costoPlanilla: 600, balance: 400,  // ₡ advance not subtracted from dollars
    });
  });

  it("mixed payroll: stray advance does not reduce CRC employees' net, but is in CRC cost", () => {
    const { totales } = calcularNominaSemana(
      [
        { id: "a", salario: 300_000, moneda: "CRC" },
        { id: "b", salario: 600, moneda: "USD" },
      ],
      FULL_WEEK,
      [
        { personal_id: "a", monto: 200_000, moneda: "CRC" },
        { personal_id: "b", monto: 50_000, moneda: "CRC" },  // stray
      ],
    );

    const r = resumenReporteSemanal(totales, { CRC: 500_000 });

    expect(r.CRC).toMatchObject({ neto: 100_000, adelantos: 250_000, costoPlanilla: 350_000, balance: 150_000 });
    expect(r.USD).toMatchObject({ neto: 600, costoPlanilla: 600, ventas: 0, balance: -600 });
  });

  it("flags a negative net without changing the cost", () => {
    const { totales } = calcularNominaSemana(
      [{ id: "a", salario: 300_000, moneda: "CRC" }],
      () => 1,                                               // ₡50,000 gross
      [{ personal_id: "a", monto: 80_000, moneda: "CRC" }],
    );
    expect(resumenReporteSemanal(totales, {}).CRC).toMatchObject({
      neto: -30_000, netoNegativo: true, costoPlanilla: 50_000, balance: -50_000,
    });
  });

  it("always returns both currencies, zeroed when there is nothing to report", () => {
    expect(resumenReporteSemanal({}, {})).toEqual({
      CRC: { ventas: 0, neto: 0, adelantos: 0, adelantosOtraMoneda: 0, costoPlanilla: 0, balance: 0, netoNegativo: false },
      USD: { ventas: 0, neto: 0, adelantos: 0, adelantosOtraMoneda: 0, costoPlanilla: 0, balance: 0, netoNegativo: false },
    });
  });

  it("rounds to cents", () => {
    expect(resumenReporteSemanal({}, { CRC: 0.1 + 0.2 }).CRC.balance).toBe(0.3);
  });
});
