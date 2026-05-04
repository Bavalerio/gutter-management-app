import { AlertTriangle } from "lucide-react";
import type { LowStockAlert } from "@/modules/inventory";

interface Props {
  alerts: LowStockAlert[];
}

export function LowStockAlertList({ alerts }: Props) {
  if (!alerts.length) return null;

  return (
    <div className="card p-4 border-l-4 border-amber-400">
      <div className="flex items-center gap-2 mb-3">
        <AlertTriangle size={16} className="text-amber-500" />
        <span className="text-sm font-semibold text-amber-800">Alertas de stock bajo</span>
      </div>
      <ul className="space-y-1.5">
        {alerts.map(a => (
          <li key={a.id} className="flex items-center justify-between text-sm">
            <span className="text-gray-700">{a.name}</span>
            <span className="badge-warning">{a.cantidad} restantes</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
