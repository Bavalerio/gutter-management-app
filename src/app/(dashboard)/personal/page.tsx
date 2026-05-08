export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/modules/auth";
import { TopBar } from "@/components/layout/TopBar";
import { PersonalClient } from "./PersonalClient";

export default async function PersonalPage() {
  const user = await getCurrentUser();
  if (user.role !== "admin") redirect("/inventario");

  const t = await getTranslations("personal");
  return (
    <div>
      <TopBar title={t("title")} />
      <PersonalClient />
    </div>
  );
}
