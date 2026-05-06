export const dynamic = "force-dynamic";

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
  const sp = await searchParams;
  const t = await getTranslations("finanzas");

  const filters: FinanceFilters = {
    desde:  sp.desde || undefined,
    hasta:  sp.hasta || undefined,
    tipo:   (sp.tipo as "ingreso" | "egreso") || undefined,
    pais:   (sp.pais as "CR" | "PA")          || undefined,
    q:      sp.q    || undefined,
  };

  const [transactions, summary, user] = await Promise.all([
    getTransactions(filters),
    getFinanceSummary(),
    getCurrentUser(),
  ]);

  return (
    <div>
      <TopBar title={t("title")} />
      <BalanceCards summary={summary} />
      <FinanzasClient transactions={transactions} userId={user.id} filters={filters} />
    </div>
  );
}
