export const dynamic = "force-dynamic";

import { TopBar } from "@/components/layout/TopBar";
import { NuevoContratoForm } from "./NuevoContratoForm";
import { getTranslations } from "next-intl/server";

export default async function NuevoContratoPage() {
  const t = await getTranslations("contratos");
  return (
    <div>
      <TopBar title={t("nuevo")} />
      <NuevoContratoForm />
    </div>
  );
}
