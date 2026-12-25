export const dynamic = "force-dynamic";

import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { TopBar } from "@/components/layout/TopBar";
import { BackLink } from "@/components/layout/BackLink";
import { getContratoById, fetchContratoAuditLog } from "@/modules/contratos";
import { ContratoForm } from "../../ContratoForm";
import { ContratoHistorial } from "./ContratoHistorial";

export default async function EditarContratoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [contrato, t, historial] = await Promise.all([getContratoById(id), getTranslations("contratos"), fetchContratoAuditLog(id)]);
  if (!contrato) notFound();
  if (contrato.estado !== "borrador") redirect("/contratos");

  return (
    <div>
      <TopBar title={t("editarContrato", { numero: contrato.numero })} action={<BackLink href="/contratos" />} />
      <ContratoForm contrato={contrato} />
      <ContratoHistorial entries={historial} />
    </div>
  );
}
