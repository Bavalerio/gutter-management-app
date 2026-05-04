import { AlertTriangle } from "lucide-react";

interface Props {
  cantidad: number;
  threshold: number;
}

export function LowStockBadge({ cantidad, threshold }: Props) {
  if (cantidad >= threshold) return null;
  return (
    <span className="badge-warning inline-flex items-center gap-1">
      <AlertTriangle size={11} />
      Bajo stock ({cantidad})
    </span>
  );
}
