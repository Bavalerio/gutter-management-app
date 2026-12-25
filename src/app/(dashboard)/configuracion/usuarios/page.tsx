export const dynamic = "force-dynamic";

import { getCurrentUser } from "@/modules/auth";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/layout/TopBar";
import { BackLink } from "@/components/layout/BackLink";
import { UsuariosClient } from "./UsuariosClient";
import { getTranslations } from "next-intl/server";

export default async function UsuariosPage() {
  const [user, t] = await Promise.all([
    getCurrentUser(),
    getTranslations("usuarios"),
  ]);
  if (user.role !== "admin") redirect("/configuracion");

  return (
    <div>
      <TopBar title={t("title")} action={<BackLink href="/configuracion" />} />
      <UsuariosClient currentUserId={user.id} />
    </div>
  );
}
