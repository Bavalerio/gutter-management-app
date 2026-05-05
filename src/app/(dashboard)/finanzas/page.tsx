export const dynamic = "force-dynamic";

import { getTransactions, getFinanceSummary } from "@/modules/finance";
import { getCurrentUser } from "@/modules/auth";
import { TopBar } from "@/components/layout/TopBar";
import { BalanceCards } from "@/components/finance/BalanceCard";
import { FinanzasClient } from "./FinanzasClient";

export default async function FinanzasPage() {
  const [transactions, summary, user] = await Promise.all([
    getTransactions(),
    getFinanceSummary(),
    getCurrentUser(),
  ]);

  return (
    <div>
      <TopBar title="Finanzas" />
      <BalanceCards summary={summary} />
      <FinanzasClient transactions={transactions} userId={user.id} />
    </div>
  );
}
