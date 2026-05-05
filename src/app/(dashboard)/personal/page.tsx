export const dynamic = "force-dynamic";

import { getTranslations } from "next-intl/server";
import { TopBar } from "@/components/layout/TopBar";
import { PersonalClient } from "./PersonalClient";

export default async function PersonalPage() {
  const t = await getTranslations("personal");
  return (
    <div>
      <TopBar title={t("title")} />
      <PersonalClient />
    </div>
  );
}
