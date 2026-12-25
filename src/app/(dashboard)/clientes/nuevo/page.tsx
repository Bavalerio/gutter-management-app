import { getTranslations } from "next-intl/server";
import { TopBar } from "@/components/layout/TopBar";
import { BackLink } from "@/components/layout/BackLink";
import { NuevoClienteForm } from "./NuevoClienteForm";

export default async function NuevoClientePage() {
  const t = await getTranslations("clientes");
  return (
    <div>
      <TopBar title={t("nuevo")} action={<BackLink href="/clientes" />} />
      <NuevoClienteForm />
    </div>
  );
}
