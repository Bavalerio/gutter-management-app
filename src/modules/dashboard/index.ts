// PUBLIC INTERFACE — read-only orchestrator; never touches DB directly
export type { DashboardData } from "./types";

import { getInventorySummary, getLowStockAlerts } from "@/modules/inventory";
import { getSalesSummary } from "@/modules/sales";
import { getFinanceSummary } from "@/modules/finance";
import type { DashboardData } from "./types";

export async function getDashboardData(): Promise<DashboardData> {
  const [inventory, sales, finance, low_stock_alerts] = await Promise.all([
    getInventorySummary(),
    getSalesSummary(),
    getFinanceSummary(),
    getLowStockAlerts(),
  ]);

  return {
    inventory,
    sales,
    finance,
    low_stock_alerts,
    recent_sales_count: sales.num_ventas,
  };
}
