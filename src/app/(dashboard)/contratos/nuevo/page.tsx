export const dynamic = "force-dynamic";

import { TopBar } from "@/components/layout/TopBar";
import { BackLink } from "@/components/layout/BackLink";
import { ContratoForm } from "../ContratoForm";
import { getTranslations } from "next-intl/server";

export default async function NuevoContratoPage() {
  const t = await getTranslations("contratos");
  return (
    <div>
      <TopBar title={t("nuevo")} action={<BackLink href="/contratos" />} />
      <ContratoForm />
    </div>
  );
}
