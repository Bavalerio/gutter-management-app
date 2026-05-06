export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getSaleById, getAuditLog } from "@/modules/sales";
import { TopBar } from "@/components/layout/TopBar";
import { VentaDetailClient } from "./VentaDetailClient";
import { getTranslations } from "next-intl/server";

export default async function VentaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [venta, auditLog, t] = await Promise.all([
    getSaleById(id),
    getAuditLog(id),
    getTranslations("ventas"),
  ]);

  if (!venta) notFound();

  return (
    <div>
      <TopBar
        title={t("facturaNumero", { num: venta.numero_factura })}
        action={
          <Link href="/ventas" className="btn-secondary flex items-center gap-1.5 text-sm py-1.5">
            <ArrowLeft size={14} /> {t("volver")}
          </Link>
        }
      />
      <VentaDetailClient venta={venta} auditLog={auditLog} />
    </div>
  );
}
