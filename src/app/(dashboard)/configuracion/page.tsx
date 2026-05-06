export const dynamic = "force-dynamic";

import { getTranslations } from "next-intl/server";
import { TopBar } from "@/components/layout/TopBar";
import { getCurrentUser } from "@/modules/auth";
import { ConfiguracionClient } from "./ConfiguracionClient";

export default async function ConfiguracionPage() {
  const [user, t] = await Promise.all([getCurrentUser(), getTranslations("configuracion")]);
  return (
    <div>
      <TopBar title={t("title")} />
      <ConfiguracionClient user={user} />
    </div>
  );
}
