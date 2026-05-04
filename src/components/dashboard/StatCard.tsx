import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  label: string;
  value: string;
  sub?: string;
  icon: LucideIcon;
  variant?: "default" | "warning" | "success" | "danger";
}

const variants = {
  default: "bg-blue-50 text-blue-600",
  warning: "bg-amber-50 text-amber-600",
  success: "bg-green-50 text-green-600",
  danger:  "bg-red-50 text-red-600",
};

export function StatCard({ label, value, sub, icon: Icon, variant = "default" }: Props) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-1">{label}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
          {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
        </div>
        <div className={cn("p-2.5 rounded-lg", variants[variant])}>
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}
