import { getTranslations } from "next-intl/server";
import { TopBar } from "@/components/layout/TopBar";
import { InventarioClient } from "./InventarioClient";

export default async function InventarioPage() {
  const t = await getTranslations("inventario");
  return (
    <div>
      <TopBar title={t("title")} />
      <InventarioClient />
    </div>
  );
}
