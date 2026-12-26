import { db, schema } from "@/db";
import { eq, asc, desc, gte, lte, ilike, and, sql } from "drizzle-orm";
import type { Transaction, CreateTransactionInput, FinanceFilters, BalanceRow, FinanceSummary } from "./types";
import { todayIn } from "@/lib/business-date";
import type { DbExecutor } from "@/db/executor";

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
  const conditions = [];
  if (filters?.tipo)   conditions.push(eq(schema.finanzas.tipo, filters.tipo));
  if (filters?.pais)   conditions.push(eq(schema.finanzas.pais, filters.pais));
  if (filters?.moneda) conditions.push(eq(schema.finanzas.moneda, filters.moneda));
  if (filters?.desde)  conditions.push(gte(schema.finanzas.fecha, filters.desde));
  if (filters?.hasta)  conditions.push(lte(schema.finanzas.fecha, filters.hasta));
  if (filters?.q)      conditions.push(ilike(schema.finanzas.descripcion, `%${filters.q}%`));

  const rows = await db.select().from(schema.finanzas)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(schema.finanzas.fecha));
  return rows.map(toModel);
}

export async function insertTransaction(input: CreateTransactionInput, executor: DbExecutor = db): Promise<Transaction> {
  const rows = await executor.insert(schema.finanzas).values({
    tipo:        input.tipo,
    monto:       String(input.monto),
    descripcion: input.descripcion,
    categoria:   input.categoria ?? null,
    fecha:       input.fecha ?? todayIn(input.pais),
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
