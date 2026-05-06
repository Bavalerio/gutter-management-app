import type { Moneda, Pais } from "@/modules/sales/types";

export type TransactionType = "ingreso" | "egreso";

export interface Transaction {
  id: string;
  tipo: TransactionType;
  monto: number;
  descripcion: string;
  categoria: string | null;
  fecha: string;
  moneda: Moneda;
  pais: Pais;
  venta_id: string | null;
  created_by: string | null;
  created_at: string;
}

export interface BalanceRow {
  pais: Pais;
  moneda: Moneda;
  total_ingresos: number;
  total_egresos: number;
  balance: number;
}

export interface CreateTransactionInput {
  tipo: TransactionType;
  monto: number;
  descripcion: string;
  categoria?: string;
  fecha?: string;
  moneda: Moneda;
  pais: Pais;
  created_by: string;
}

export interface FinanceFilters {
  tipo?: TransactionType;
  pais?: Pais;
  moneda?: Moneda;
  desde?: string;
  hasta?: string;
  q?: string;
}

export interface FinanceSummary {
  balance_cr_crc: number;
  balance_pa_usd: number;
  ingresos_cr: number;
  egresos_cr: number;
  ingresos_pa: number;
  egresos_pa: number;
}
