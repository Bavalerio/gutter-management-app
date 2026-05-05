export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getSaleById, getAuditLog } from "@/modules/sales";
import { TopBar } from "@/components/layout/TopBar";
import { VentaDetailClient } from "./VentaDetailClient";

export default async function VentaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [venta, auditLog] = await Promise.all([getSaleById(id), getAuditLog(id)]);

  if (!venta) notFound();

  return (
    <div>
      <TopBar
        title={`Factura ${venta.numero_factura}`}
        action={
          <Link href="/ventas" className="btn-secondary flex items-center gap-1.5 text-sm py-1.5">
            <ArrowLeft size={14} /> Volver
          </Link>
        }
      />
      <VentaDetailClient venta={venta} auditLog={auditLog} />
    </div>
  );
}
