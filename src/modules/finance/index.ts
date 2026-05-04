// PUBLIC INTERFACE — only import from this file
export type {
  Transaction, BalanceRow, CreateTransactionInput,
  FinanceFilters, FinanceSummary, TransactionType,
} from "./types";

import { fetchTransactions, insertTransaction, fetchBalanceActual, fetchFinanceSummary } from "./queries";
import type { CreateTransactionInput, FinanceFilters } from "./types";

export const getTransactions = (filters?: FinanceFilters) => fetchTransactions(filters);
export const getBalance = fetchBalanceActual;
export const getFinanceSummary = fetchFinanceSummary;

export async function recordIncome(input: Omit<CreateTransactionInput, "tipo">): Promise<void> {
  await insertTransaction({ ...input, tipo: "ingreso" });
}

export async function recordExpense(input: Omit<CreateTransactionInput, "tipo">): Promise<void> {
  await insertTransaction({ ...input, tipo: "egreso" });
}
