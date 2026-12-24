/**
 * Pure payroll calculations for the Personal module.
 *
 * No DB, no React: safe to import from client components and server code alike.
 * All money results are rounded to cents (NUMERIC(12,2) in the DB) so that
 * floating point noise (e.g. 0.1 + 0.2) never leaks into the UI or totals.
 *
 * Currency rule: amounts in different currencies are NEVER added or subtracted
 * from each other (there is no FX rate). Advances are kept in per-currency
 * buckets; an advance only reduces a salary paid in the same currency. This
 * matters when an employee's currency changes after an advance was recorded
 * (the advance keeps its original currency for historical accuracy).
 * Unsupported currencies throw `MonedaNoSoportadaError` rather than being
 * silently dropped or mis-bucketed.
 */
import type { Moneda } from "./types";

/** Working days per pay week (Mon–Sat). */
export const DIAS_LABORALES_SEMANA = 6;

export const MONEDAS: readonly Moneda[] = ["CRC", "USD"];

export class MonedaNoSoportadaError extends Error {
  constructor(readonly moneda: string) {
    super(`Moneda no soportada: ${moneda}`);
    this.name = "MonedaNoSoportadaError";
  }
}

function assertMoneda(moneda: string): asserts moneda is Moneda {
  if (!(MONEDAS as readonly string[]).includes(moneda)) throw new MonedaNoSoportadaError(moneda);
}

/** Round a money amount to 2 decimals (half away from zero). */
export function redondearCentimos(valor: number): number {
  return Math.sign(valor) * Math.round((Math.abs(valor) + Number.EPSILON) * 100) / 100;
}

/** Per-currency totals: always exactly the CRC and USD keys (0 when empty). */
export type TotalesPorMoneda = Record<Moneda, number>;

function totalesVacios(): TotalesPorMoneda {
  return { CRC: 0, USD: 0 };
}

/**
 * Gross weekly pay prorated by attendance.
 * @param salarioBase           Weekly salary (`personal.salario`).
 * @param valorTotalAsistencia  Sum of `asistencia.valor` (0 / 0.5 / 1 per day) for Mon–Sat.
 */
export function calcularSalarioBruto(salarioBase: number, valorTotalAsistencia: number): number {
  return redondearCentimos(salarioBase * (valorTotalAsistencia / DIAS_LABORALES_SEMANA));
}

/**
 * Internal scalar primitive: `salarioBase * (valorTotalAsistencia / 6) - totalAdelantos`.
 * Deliberately NOT exported: it is currency-unaware, so callers must go through
 * `calcularSalarioSemana`, which only subtracts same-currency advances.
 */
function calcularSalarioNeto(salarioBase: number, valorTotalAsistencia: number, totalAdelantos: number): number {
  return redondearCentimos(calcularSalarioBruto(salarioBase, valorTotalAsistencia) - totalAdelantos);
}

/**
 * Aggregate any money amount by currency. Always returns both CRC and USD keys.
 * Accepts `moneda: string` so `Empleado[]` can be passed without casting.
 * @throws MonedaNoSoportadaError for any currency other than CRC/USD.
 */
export function sumarPorMoneda<T extends { moneda: string }>(
  items: readonly T[],
  getMonto: (item: T) => number,
): TotalesPorMoneda {
  const totals = totalesVacios();
  for (const item of items) {
    assertMoneda(item.moneda);
    totals[item.moneda] = redondearCentimos(totals[item.moneda] + getMonto(item));
  }
  return totals;
}

/**
 * Advance totals per employee (`personal_id`), split by currency.
 * Employees without advances are absent from the map.
 * @throws MonedaNoSoportadaError for any currency other than CRC/USD.
 */
export function totalAdelantosPorEmpleado(
  adelantos: ReadonlyArray<{ personal_id: string; monto: number; moneda: string }>,
): Record<string, TotalesPorMoneda> {
  const porEmpleado: Record<string, Array<{ moneda: string; monto: number }>> = {};
  for (const a of adelantos) (porEmpleado[a.personal_id] ??= []).push(a);
  return Object.fromEntries(
    Object.entries(porEmpleado).map(([id, items]) => [id, sumarPorMoneda(items, a => a.monto)]),
  );
}

export interface SalarioSemanaParams {
  salarioBase: number;
  /** Currency the employee is paid in (`personal.moneda`). */
  moneda: string;
  valorTotalAsistencia: number;
  /** This employee's advances for the week, by currency (an entry of `totalAdelantosPorEmpleado`). */
  adelantos?: Partial<TotalesPorMoneda>;
}

export interface SalarioSemana {
  moneda: Moneda;
  /** Attendance-prorated pay, in `moneda`. */
  bruto: number;
  /** Advances in `moneda` (the ones subtracted). */
  adelantos: number;
  /** `bruto - adelantos`, in `moneda`: what is still owed at week end. May be negative. */
  neto: number;
  /** `neto < 0` (advances exceed this week's pay), surfaced for UI/report styling. */
  negativo: boolean;
  /**
   * This employee's advances in OTHER currencies (recorded before their
   * currency changed). NOT subtracted from `neto` (no FX rate); they are
   * reported in that currency's bucket by `totalesNetosPorMoneda`.
   * The key for `moneda` itself is always 0.
   */
  adelantosOtraMoneda: TotalesPorMoneda;
}

/**
 * One employee's weekly pay, enforcing the currency rule.
 * @throws MonedaNoSoportadaError when `moneda` is not CRC/USD.
 */
export function calcularSalarioSemana({
  salarioBase, moneda, valorTotalAsistencia, adelantos = {},
}: SalarioSemanaParams): SalarioSemana {
  assertMoneda(moneda);
  const mismaMoneda = adelantos[moneda] ?? 0;
  const adelantosOtraMoneda = totalesVacios();
  for (const m of MONEDAS) if (m !== moneda) adelantosOtraMoneda[m] = adelantos[m] ?? 0;
  const neto = calcularSalarioNeto(salarioBase, valorTotalAsistencia, mismaMoneda);
  return {
    moneda,
    bruto: calcularSalarioBruto(salarioBase, valorTotalAsistencia),
    adelantos: mismaMoneda,
    neto,
    negativo: neto < 0,
    adelantosOtraMoneda,
  };
}

/** Payroll figures for one currency. All amounts are in `moneda` only. */
export interface TotalMoneda {
  moneda: Moneda;
  /** Employees currently paid in this currency. */
  empleados: number;
  /** Sum of those employees' gross (attendance-prorated) pay. */
  bruto: number;
  /** ALL advances recorded in this currency for the week: cash already paid out. */
  adelantos: number;
  /**
   * Part of `adelantos` belonging to employees now paid in ANOTHER currency.
   * It is not deducted from anyone's pay in this currency, which is why
   * `neto + adelantos` can exceed `bruto`.
   */
  adelantosOtraMoneda: number;
  /** Still owed at week end: sum of the employees' `neto` = `bruto - (adelantos - adelantosOtraMoneda)`. May be negative. */
  neto: number;
  /** Total labor cash out in this currency for the week: `neto + adelantos` (use this for cost/balance). */
  total: number;
  /** `neto < 0`, surfaced for styling. */
  negativo: boolean;
}

/**
 * Per-currency payroll totals. A currency is present iff it has at least one
 * employee paid in it OR a non-zero advance recorded in it (so a stray advance
 * whose employee switched currency is never dropped). Absent = nothing to report.
 */
export type TotalesNomina = Partial<Record<Moneda, TotalMoneda>>;

/**
 * Aggregate weekly pay into per-currency buckets. Amounts are only ever
 * combined with amounts of the same currency, and every advance appears in
 * exactly one bucket (its own currency).
 */
export function totalesNetosPorMoneda(salarios: readonly SalarioSemana[]): TotalesNomina {
  const acc: Record<Moneda, Omit<TotalMoneda, "moneda" | "total" | "negativo">> = {
    CRC: { empleados: 0, bruto: 0, adelantos: 0, adelantosOtraMoneda: 0, neto: 0 },
    USD: { empleados: 0, bruto: 0, adelantos: 0, adelantosOtraMoneda: 0, neto: 0 },
  };
  for (const s of salarios) {
    const b = acc[s.moneda];
    b.empleados += 1;
    b.bruto = redondearCentimos(b.bruto + s.bruto);
    b.adelantos = redondearCentimos(b.adelantos + s.adelantos);
    b.neto = redondearCentimos(b.neto + s.neto);
    for (const m of MONEDAS) {
      const otra = s.adelantosOtraMoneda[m];
      if (m === s.moneda || otra === 0) continue;
      acc[m].adelantos = redondearCentimos(acc[m].adelantos + otra);
      acc[m].adelantosOtraMoneda = redondearCentimos(acc[m].adelantosOtraMoneda + otra);
    }
  }
  const totales: TotalesNomina = {};
  for (const m of MONEDAS) {
    const b = acc[m];
    if (b.empleados === 0 && b.adelantos === 0) continue;
    totales[m] = { moneda: m, ...b, total: redondearCentimos(b.neto + b.adelantos), negativo: b.neto < 0 };
  }
  return totales;
}

export interface NominaSemana {
  /** Weekly pay per employee id. */
  porEmpleado: Record<string, SalarioSemana>;
  /** Per-currency totals (see `totalesNetosPorMoneda`). */
  totales: TotalesNomina;
}

/**
 * Whole-payroll weekly computation: the same per-employee + per-currency math
 * the Personal page performs, packaged for server-side consumers (weekly report).
 * Advances for employees not in `empleados` are ignored, matching the page,
 * which only totals the employees it lists.
 */
export function calcularNominaSemana(
  empleados: ReadonlyArray<{ id: string; salario: number; moneda: string }>,
  valorAsistencia: (personalId: string) => number,
  adelantos: ReadonlyArray<{ personal_id: string; monto: number; moneda: string }>,
): NominaSemana {
  const adelantosPorEmpleado = totalAdelantosPorEmpleado(adelantos);
  const porEmpleado: Record<string, SalarioSemana> = {};
  for (const emp of empleados) {
    porEmpleado[emp.id] = calcularSalarioSemana({
      salarioBase: emp.salario,
      moneda: emp.moneda,
      valorTotalAsistencia: valorAsistencia(emp.id),
      adelantos: adelantosPorEmpleado[emp.id],
    });
  }
  return { porEmpleado, totales: totalesNetosPorMoneda(Object.values(porEmpleado)) };
}
