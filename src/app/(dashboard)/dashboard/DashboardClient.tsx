"use client";

import useSWR from "swr";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Package, ShoppingCart, TrendingUp, TrendingDown } from "lucide-react";
import { TopBar } from "@/components/layout/TopBar";
import { StatCard } from "@/components/dashboard/StatCard";
import { LowStockAlertList } from "@/components/dashboard/LowStockAlertList";
import { formatCurrency } from "@/lib/utils";
import type { InventorySummary, LowStockAlert } from "@/modules/inventory";
import type { FinanceSummary } from "@/modules/finance";

interface DashboardData {
  inventory: InventorySummary;
  finance: FinanceSummary;
  low_stock_alerts: LowStockAlert[];
  recent_sales_count: number;
}

const fetcher = async (url: string): Promise<DashboardData> => {
  const res = await fetch(url);
  if (!res.ok) {
    const err = Object.assign(new Error("Dashboard request failed"), { status: res.status });
    throw err;
  }
  return res.json();
};

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 bg-gray-200 rounded w-48" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="card p-5 h-24 bg-gray-100" />
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-5 h-36 bg-gray-100" />
        <div className="card p-5 h-36 bg-gray-100" />
      </div>
      <div className="card p-5 h-28 bg-gray-100" />
    </div>
  );
}

export function DashboardClient() {
  const router = useRouter();
  const t = useTranslations("dashboard");
  const ti = useTranslations("inventario");

  const { data, error, isLoading } = useSWR<DashboardData>("/api/dashboard", fetcher, {
    dedupingInterval: 12 * 60 * 60 * 1000,
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
  });

  useEffect(() => {
    if ((error as { status?: number })?.status === 401) router.push("/sign-in");
  }, [error, router]);

  if (isLoading) return <DashboardSkeleton />;

  if (error || !data) {
    return (
      <div className="space-y-6">
        <TopBar title={t("title")} />
        <div className="card p-5 text-center text-sm text-red-500">
          Error cargando el dashboard. Intenta de nuevo.
        </div>
      </div>
    );
  }

  const { inventory, finance, low_stock_alerts, recent_sales_count } = data;
  const totalInventory = inventory.laminas.total + inventory.tornillos.total + inventory.duretanes.total;
  const totalAlerts = inventory.laminas.low_stock + inventory.tornillos.low_stock + inventory.duretanes.low_stock;

  return (
    <div className="space-y-6">
      <TopBar title={t("title")} />

      {low_stock_alerts.length > 0 && (
        <LowStockAlertList alerts={low_stock_alerts} />
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label={t("ventasTotales")}
          value={recent_sales_count.toString()}
          sub={t("todasVentas")}
          icon={ShoppingCart}
          variant="default"
        />
        <StatCard
          label={t("inventario")}
          value={totalInventory.toString()}
          sub={totalAlerts > 0 ? t("enBajoStock", { count: totalAlerts }) : t("stockSaludable")}
          icon={Package}
          variant={totalAlerts > 0 ? "warning" : "default"}
        />
        <StatCard
          label={t("balanceCR")}
          value={formatCurrency(finance.balance_cr_crc, "CRC")}
          sub="Costa Rica"
          icon={finance.balance_cr_crc >= 0 ? TrendingUp : TrendingDown}
          variant={finance.balance_cr_crc >= 0 ? "success" : "danger"}
        />
        <StatCard
          label={t("balancePA")}
          value={formatCurrency(finance.balance_pa_usd, "USD")}
          sub="Panamá"
          icon={finance.balance_pa_usd >= 0 ? TrendingUp : TrendingDown}
          variant={finance.balance_pa_usd >= 0 ? "success" : "danger"}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">{t("costaRicaCRC")}</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">{t("ingresos")}</span>
              <span className="text-green-700 font-medium">{formatCurrency(finance.ingresos_cr, "CRC")}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">{t("egresos")}</span>
              <span className="text-red-600 font-medium">{formatCurrency(finance.egresos_cr, "CRC")}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-gray-100">
              <span className="font-medium text-gray-700">{t("balance")}</span>
              <span className={`font-bold ${finance.balance_cr_crc >= 0 ? "text-green-700" : "text-red-600"}`}>
                {formatCurrency(finance.balance_cr_crc, "CRC")}
              </span>
            </div>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">{t("panamaUSD")}</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">{t("ingresos")}</span>
              <span className="text-green-700 font-medium">{formatCurrency(finance.ingresos_pa, "USD")}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">{t("egresos")}</span>
              <span className="text-red-600 font-medium">{formatCurrency(finance.egresos_pa, "USD")}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-gray-100">
              <span className="font-medium text-gray-700">{t("balance")}</span>
              <span className={`font-bold ${finance.balance_pa_usd >= 0 ? "text-green-700" : "text-red-600"}`}>
                {formatCurrency(finance.balance_pa_usd, "USD")}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">{t("resumenInventario")}</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-gray-500 mb-1">{ti("laminas")}</p>
            <p className="font-semibold text-gray-900">{inventory.laminas.total} {t("unidades")}</p>
            {inventory.laminas.low_stock > 0 && (
              <p className="text-amber-600 text-xs">{t("enBajoStock", { count: inventory.laminas.low_stock })}</p>
            )}
          </div>
          <div>
            <p className="text-gray-500 mb-1">{ti("tornillos")}</p>
            <p className="font-semibold text-gray-900">{inventory.tornillos.total} {t("unidades")}</p>
            {inventory.tornillos.low_stock > 0 && (
              <p className="text-amber-600 text-xs">{t("enBajoStock", { count: inventory.tornillos.low_stock })}</p>
            )}
          </div>
          <div>
            <p className="text-gray-500 mb-1">{ti("duretanes")}</p>
            <p className="font-semibold text-gray-900">{inventory.duretanes.total} {t("unidades")}</p>
            {inventory.duretanes.low_stock > 0 && (
              <p className="text-amber-600 text-xs">{t("enBajoStock", { count: inventory.duretanes.low_stock })}</p>
            )}
          </div>
          <div>
            <p className="text-gray-500 mb-1">{ti("herramientas")}</p>
            <p className="font-semibold text-gray-900">{inventory.herramientas.total} {t("unidades")}</p>
            {inventory.herramientas.damaged > 0 && (
              <p className="text-red-500 text-xs">{inventory.herramientas.damaged} {t("daniadas")}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
