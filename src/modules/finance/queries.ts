import { db, schema } from "@/db";
import { eq, asc, desc, gte, lte, sql } from "drizzle-orm";
import type { Transaction, CreateTransactionInput, FinanceFilters, BalanceRow, FinanceSummary } from "./types";

function toModel(r: typeof schema.finanzas.$inferSelect): Transaction {
  return {
    ...r,
    tipo: r.tipo as "ingreso" | "egreso",
    moneda: r.moneda as "CRC" | "USD",
    pais: r.pais as "CR" | "PA",
    monto: Number(r.monto),
    fecha: r.fecha,
    created_at: r.created_at.toISOString(),
  };
}

export async function fetchTransactions(filters?: FinanceFilters): Promise<Transaction[]> {
  let q = db.select().from(schema.finanzas).$dynamic();

  if (filters?.tipo)   q = q.where(eq(schema.finanzas.tipo, filters.tipo));
  if (filters?.pais)   q = q.where(eq(schema.finanzas.pais, filters.pais));
  if (filters?.moneda) q = q.where(eq(schema.finanzas.moneda, filters.moneda));
  if (filters?.desde)  q = q.where(gte(schema.finanzas.fecha, filters.desde));
  if (filters?.hasta)  q = q.where(lte(schema.finanzas.fecha, filters.hasta));

  const rows = await q.orderBy(desc(schema.finanzas.fecha));
  return rows.map(toModel);
}

export async function insertTransaction(input: CreateTransactionInput): Promise<Transaction> {
  const rows = await db.insert(schema.finanzas).values({
    tipo:        input.tipo,
    monto:       String(input.monto),
    descripcion: input.descripcion,
    categoria:   input.categoria ?? null,
    fecha:       input.fecha ?? new Date().toISOString().slice(0, 10),
    moneda:      input.moneda,
    pais:        input.pais,
    created_by:  input.created_by,
  }).returning();
  return toModel(rows[0]);
}

export async function fetchBalanceActual(): Promise<BalanceRow[]> {
  const rows = await db
    .select({
      pais:           schema.finanzas.pais,
      moneda:         schema.finanzas.moneda,
      total_ingresos: sql<string>`COALESCE(SUM(${schema.finanzas.monto}) FILTER (WHERE ${schema.finanzas.tipo} = 'ingreso'), 0)`,
      total_egresos:  sql<string>`COALESCE(SUM(${schema.finanzas.monto}) FILTER (WHERE ${schema.finanzas.tipo} = 'egreso'), 0)`,
      balance:        sql<string>`COALESCE(SUM(CASE WHEN ${schema.finanzas.tipo} = 'ingreso' THEN ${schema.finanzas.monto} ELSE -${schema.finanzas.monto} END), 0)`,
    })
    .from(schema.finanzas)
    .groupBy(schema.finanzas.pais, schema.finanzas.moneda);

  return rows.map(r => ({
    pais:           r.pais as import("@/modules/sales").Pais,
    moneda:         r.moneda as import("@/modules/sales").Moneda,
    total_ingresos: Number(r.total_ingresos),
    total_egresos:  Number(r.total_egresos),
    balance:        Number(r.balance),
  }));
}

export async function fetchFinanceSummary(): Promise<FinanceSummary> {
  const rows = await fetchBalanceActual();

  const find = (pais: string, moneda: string) =>
    rows.find(r => r.pais === pais && r.moneda === moneda);

  const cr = find("CR", "CRC");
  const pa = find("PA", "USD");

  return {
    balance_cr_crc: cr?.balance ?? 0,
    balance_pa_usd: pa?.balance ?? 0,
    ingresos_cr:    cr?.total_ingresos ?? 0,
    egresos_cr:     cr?.total_egresos ?? 0,
    ingresos_pa:    pa?.total_ingresos ?? 0,
    egresos_pa:     pa?.total_egresos ?? 0,
  };
}

void asc; // imported for consistency, used in other modules
