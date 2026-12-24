/**
 * Pure figures for the weekly report's payroll/balance summary.
 *
 * Kept separate from `calculos.ts` (payroll math) because it combines payroll
 * with sales for the report's balance. No DB, no Excel, no email: the route
 * only formats what this returns.
 *
 * Cost rule: payroll cost = net still owed + advances already paid. Advances are
 * real cash out during the week, so using net alone would understate labor cost
 * (and overstate the balance) by exactly the advanced amount.
 */
import { MONEDAS, redondearCentimos, type TotalesNomina, type TotalesPorMoneda } from "./calculos";
import type { Moneda } from "./types";

export interface ResumenReporteMoneda {
  /** Sales total in this currency. */
  ventas: number;
  /** Payroll still owed at week end (sum of employees' net). May be negative. */
  neto: number;
  /** All salary advances paid in this currency during the week. */
  adelantos: number;
  /** Part of `adelantos` from employees now paid in another currency. */
  adelantosOtraMoneda: number;
  /** Labor cost = `neto + adelantos`. */
  costoPlanilla: number;
  /** `ventas - costoPlanilla`. */
  balance: number;
  /** `neto < 0` (advances exceed this week's pay). */
  netoNegativo: boolean;
}

/**
 * Per-currency summary for the weekly report. Always returns both CRC and USD
 * (zeroed when there is nothing), because the report always prints both.
 * @param totales          `calcularNominaSemana(...).totales`
 * @param ventasPorMoneda  Sales totals per currency (missing = 0).
 */
export function resumenReporteSemanal(
  totales: TotalesNomina,
  ventasPorMoneda: Partial<TotalesPorMoneda>,
): Record<Moneda, ResumenReporteMoneda> {
  const resumen = {} as Record<Moneda, ResumenReporteMoneda>;
  for (const m of MONEDAS) {
    const t = totales[m];
    const ventas = redondearCentimos(ventasPorMoneda[m] ?? 0);
    const costoPlanilla = t?.total ?? 0;
    resumen[m] = {
      ventas,
      neto: t?.neto ?? 0,
      adelantos: t?.adelantos ?? 0,
      adelantosOtraMoneda: t?.adelantosOtraMoneda ?? 0,
      costoPlanilla,
      balance: redondearCentimos(ventas - costoPlanilla),
      netoNegativo: t?.negativo ?? false,
    };
  }
  return resumen;
}
