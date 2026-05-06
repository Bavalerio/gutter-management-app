export const dynamic = "force-dynamic";

import Link from "next/link";
import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getSales } from "@/modules/sales";
import type { SaleFilters, VentaEstado, Pais } from "@/modules/sales";
import { TopBar } from "@/components/layout/TopBar";
import { VentasClient } from "./VentasClient";

interface Props {
  searchParams: Promise<{
    desde?: string;
    hasta?: string;
    estado?: string;
    pais?: string;
    q?: string;
  }>;
}

export default async function VentasPage({ searchParams }: Props) {
  const sp = await searchParams;
  const t = await getTranslations("ventas");

  const filters: SaleFilters = {
    desde:  sp.desde  || undefined,
    hasta:  sp.hasta  || undefined,
    estado: (sp.estado as VentaEstado) || undefined,
    pais:   (sp.pais   as Pais)        || undefined,
    q:      sp.q      || undefined,
  };

  const ventas = await getSales(filters);

  return (
    <div>
      <TopBar
        title={t("title")}
        action={
          <Link href="/ventas/nueva" className="btn-primary flex items-center gap-2 text-sm">
            <Plus size={16} /> {t("nueva")}
          </Link>
        }
      />
      <VentasClient ventas={ventas} filters={filters} />
    </div>
  );
}
