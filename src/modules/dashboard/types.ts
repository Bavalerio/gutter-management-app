import type { LowStockAlert, InventorySummary } from "@/modules/inventory/types";
import type { SalesSummary } from "@/modules/sales/types";
import type { FinanceSummary } from "@/modules/finance/types";

export interface DashboardData {
  inventory: InventorySummary;
  sales: SalesSummary;
  finance: FinanceSummary;
  low_stock_alerts: LowStockAlert[];
  recent_sales_count: number;
}
