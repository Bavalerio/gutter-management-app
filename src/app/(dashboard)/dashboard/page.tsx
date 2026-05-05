export const dynamic = "force-dynamic";

import { Package, ShoppingCart, TrendingUp, TrendingDown } from "lucide-react";
import { getDashboardData } from "@/modules/dashboard";
import { TopBar } from "@/components/layout/TopBar";
import { StatCard } from "@/components/dashboard/StatCard";
import { LowStockAlertList } from "@/components/dashboard/LowStockAlertList";
import { formatCurrency } from "@/lib/utils";

export default async function DashboardPage() {
  const data = await getDashboardData();
  const { inventory, finance, low_stock_alerts, recent_sales_count } = data;

  const totalInventory = inventory.laminas.total + inventory.tornillos.total + inventory.duretanes.total;
  const totalAlerts = inventory.laminas.low_stock + inventory.tornillos.low_stock + inventory.duretanes.low_stock;

  return (
    <div className="space-y-6">
      <TopBar title="Inicio" />

      {low_stock_alerts.length > 0 && (
        <LowStockAlertList alerts={low_stock_alerts} />
      )}

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Ventas totales"
          value={recent_sales_count.toString()}
          sub="todas las ventas"
          icon={ShoppingCart}
          variant="default"
        />
        <StatCard
          label="Inventario"
          value={totalInventory.toString()}
          sub={totalAlerts > 0 ? `${totalAlerts} en bajo stock` : "stock saludable"}
          icon={Package}
          variant={totalAlerts > 0 ? "warning" : "default"}
        />
        <StatCard
          label="Balance CR"
          value={formatCurrency(finance.balance_cr_crc, "CRC")}
          sub="Costa Rica"
          icon={finance.balance_cr_crc >= 0 ? TrendingUp : TrendingDown}
          variant={finance.balance_cr_crc >= 0 ? "success" : "danger"}
        />
        <StatCard
          label="Balance PA"
          value={formatCurrency(finance.balance_pa_usd, "USD")}
          sub="Panamá"
          icon={finance.balance_pa_usd >= 0 ? TrendingUp : TrendingDown}
          variant={finance.balance_pa_usd >= 0 ? "success" : "danger"}
        />
      </div>

      {/* Finance breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Costa Rica — ₡ CRC</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Ingresos</span>
              <span className="text-green-700 font-medium">{formatCurrency(finance.ingresos_cr, "CRC")}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Egresos</span>
              <span className="text-red-600 font-medium">{formatCurrency(finance.egresos_cr, "CRC")}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-gray-100">
              <span className="font-medium text-gray-700">Balance</span>
              <span className={`font-bold ${finance.balance_cr_crc >= 0 ? "text-green-700" : "text-red-600"}`}>
                {formatCurrency(finance.balance_cr_crc, "CRC")}
              </span>
            </div>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Panamá — $ USD</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Ingresos</span>
              <span className="text-green-700 font-medium">{formatCurrency(finance.ingresos_pa, "USD")}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Egresos</span>
              <span className="text-red-600 font-medium">{formatCurrency(finance.egresos_pa, "USD")}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-gray-100">
              <span className="font-medium text-gray-700">Balance</span>
              <span className={`font-bold ${finance.balance_pa_usd >= 0 ? "text-green-700" : "text-red-600"}`}>
                {formatCurrency(finance.balance_pa_usd, "USD")}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Inventory summary */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">Resumen de inventario</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-gray-500 mb-1">Láminas</p>
            <p className="font-semibold text-gray-900">{inventory.laminas.total} unidades</p>
            {inventory.laminas.low_stock > 0 && (
              <p className="text-amber-600 text-xs">{inventory.laminas.low_stock} en bajo stock</p>
            )}
          </div>
          <div>
            <p className="text-gray-500 mb-1">Tornillos</p>
            <p className="font-semibold text-gray-900">{inventory.tornillos.total} unidades</p>
            {inventory.tornillos.low_stock > 0 && (
              <p className="text-amber-600 text-xs">{inventory.tornillos.low_stock} en bajo stock</p>
            )}
          </div>
          <div>
            <p className="text-gray-500 mb-1">Duretanes</p>
            <p className="font-semibold text-gray-900">{inventory.duretanes.total} unidades</p>
            {inventory.duretanes.low_stock > 0 && (
              <p className="text-amber-600 text-xs">{inventory.duretanes.low_stock} en bajo stock</p>
            )}
          </div>
          <div>
            <p className="text-gray-500 mb-1">Herramientas</p>
            <p className="font-semibold text-gray-900">{inventory.herramientas.total} unidades</p>
            {inventory.herramientas.damaged > 0 && (
              <p className="text-red-500 text-xs">{inventory.herramientas.damaged} dañadas</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
