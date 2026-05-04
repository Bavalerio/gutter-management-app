import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Transaction, CreateTransactionInput, FinanceFilters, BalanceRow, FinanceSummary } from "./types";

export async function fetchTransactions(filters?: FinanceFilters): Promise<Transaction[]> {
  const sb = await getSupabaseServerClient();
  let q = sb.from("finanzas").select("*").order("fecha", { ascending: false });

  if (filters?.tipo) q = q.eq("tipo", filters.tipo);
  if (filters?.pais) q = q.eq("pais", filters.pais);
  if (filters?.moneda) q = q.eq("moneda", filters.moneda);
  if (filters?.desde) q = q.gte("fecha", filters.desde);
  if (filters?.hasta) q = q.lte("fecha", filters.hasta);

  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function insertTransaction(input: CreateTransactionInput): Promise<Transaction> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb
    .from("finanzas")
    .insert({
      tipo: input.tipo,
      monto: input.monto,
      descripcion: input.descripcion,
      categoria: input.categoria ?? null,
      fecha: input.fecha ?? new Date().toISOString().slice(0, 10),
      moneda: input.moneda,
      pais: input.pais,
      created_by: input.created_by,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function fetchBalanceActual(): Promise<BalanceRow[]> {
  const sb = await getSupabaseServerClient();
  const { data, error } = await sb.from("balance_actual").select("*");
  if (error) throw new Error(error.message);
  return data ?? [];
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
    ingresos_cr: cr?.total_ingresos ?? 0,
    egresos_cr: cr?.total_egresos ?? 0,
    ingresos_pa: pa?.total_ingresos ?? 0,
    egresos_pa: pa?.total_egresos ?? 0,
  };
}
