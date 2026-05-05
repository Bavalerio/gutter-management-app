export const dynamic = "force-dynamic";

import { getCurrentUser } from "@/modules/auth";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/layout/TopBar";
import { UsuariosClient } from "./UsuariosClient";

export default async function UsuariosPage() {
  const user = await getCurrentUser();
  if (user.role !== "admin") redirect("/configuracion");

  return (
    <div>
      <TopBar title="Gestión de usuarios" />
      <UsuariosClient currentUserId={user.id} />
    </div>
  );
}
