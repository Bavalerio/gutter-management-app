export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { getSaleById, getAuditLog } from "@/modules/sales";
import { TopBar } from "@/components/layout/TopBar";
import { BackLink } from "@/components/layout/BackLink";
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
        action={<BackLink href="/ventas" />}
      />
      <VentaDetailClient venta={venta} auditLog={auditLog} />
    </div>
  );
}
