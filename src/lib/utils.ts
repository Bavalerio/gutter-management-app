import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, moneda: "CRC" | "USD"): string {
  if (moneda === "CRC") {
    return "₡ " + new Intl.NumberFormat("es-CR", { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
  }
  return "$ " + new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);
}

export function formatDate(dateStr: string | Date): string {
  const d = typeof dateStr === "string" ? new Date(dateStr + "T12:00:00") : dateStr;
  return new Intl.DateTimeFormat("es-CR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
}

export function paisLabel(pais: "CR" | "PA"): string {
  return pais === "CR" ? "Costa Rica" : "Panamá";
}

export function estadoColor(estado: string): string {
  if (estado === "bueno") return "badge-success";
  if (estado === "regular") return "badge-warning";
  return "badge-danger";
}
