export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getTransactions, getFinanceSummary } from "@/modules/finance";
import type { FinanceFilters } from "@/modules/finance";
import { getCurrentUser } from "@/modules/auth";
import { getTranslations } from "next-intl/server";
import { TopBar } from "@/components/layout/TopBar";
import { BalanceCards } from "@/components/finance/BalanceCard";
import { FinanzasClient } from "./FinanzasClient";

interface Props {
  searchParams: Promise<{
    desde?: string;
    hasta?: string;
    tipo?: string;
    pais?: string;
    q?: string;
  }>;
}

export default async function FinanzasPage({ searchParams }: Props) {
  // Server-side gate (the nav link alone does not protect the ledger data).
  const user = await getCurrentUser();
  if (user.role !== "admin") redirect("/inventario");

  const sp = await searchParams;
  const t = await getTranslations("finanzas");

  const filters: FinanceFilters = {
    desde:  sp.desde || undefined,
    hasta:  sp.hasta || undefined,
    tipo:   (sp.tipo as "ingreso" | "egreso") || undefined,
    pais:   (sp.pais as "CR" | "PA")          || undefined,
    q:      sp.q    || undefined,
  };

  const [transactions, summary] = await Promise.all([
    getTransactions(filters),
    getFinanceSummary(),
  ]);

  return (
    <div>
      <TopBar title={t("title")} />
      <BalanceCards summary={summary} />
      <FinanzasClient transactions={transactions} userId={user.id} filters={filters} />
    </div>
  );
}
