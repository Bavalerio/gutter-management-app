import { formatCurrency, paisLabel } from "@/lib/utils";
import { TrendingUp, TrendingDown } from "lucide-react";
import type { FinanceSummary } from "@/modules/finance";

interface Props {
  summary: FinanceSummary;
}

export function BalanceCards({ summary }: Props) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
      <BalanceCard
        pais="CR"
        moneda="CRC"
        ingresos={summary.ingresos_cr}
        egresos={summary.egresos_cr}
        balance={summary.balance_cr_crc}
      />
      <BalanceCard
        pais="PA"
        moneda="USD"
        ingresos={summary.ingresos_pa}
        egresos={summary.egresos_pa}
        balance={summary.balance_pa_usd}
      />
    </div>
  );
}

function BalanceCard({
  pais, moneda, ingresos, egresos, balance,
}: {
  pais: "CR" | "PA"; moneda: "CRC" | "USD";
  ingresos: number; egresos: number; balance: number;
}) {
  const positive = balance >= 0;
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-gray-600">{paisLabel(pais)}</span>
        <span className="text-xs text-gray-400 font-mono">{moneda}</span>
      </div>
      <div className={`text-2xl font-bold mb-3 ${positive ? "text-green-700" : "text-red-600"}`}>
        {formatCurrency(balance, moneda)}
      </div>
      <div className="flex gap-4 text-xs">
        <div className="flex items-center gap-1 text-green-600">
          <TrendingUp size={13} />
          <span>{formatCurrency(ingresos, moneda)}</span>
        </div>
        <div className="flex items-center gap-1 text-red-500">
          <TrendingDown size={13} />
          <span>{formatCurrency(egresos, moneda)}</span>
        </div>
      </div>
    </div>
  );
}
