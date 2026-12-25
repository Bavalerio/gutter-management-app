export const dynamic = "force-dynamic";
import { fetchItems } from "@/modules/inventory";
import { NuevaVentaForm } from "./NuevaVentaForm";
import { TopBar } from "@/components/layout/TopBar";
import { BackLink } from "@/components/layout/BackLink";
import { getTranslations } from "next-intl/server";

export default async function NuevaVentaPage() {
  const [items, t] = await Promise.all([fetchItems(), getTranslations("ventas")]);
  return (
    <div>
      <TopBar title={t("nueva")} action={<BackLink href="/ventas" />} />
      <NuevaVentaForm items={items} />
    </div>
  );
}
