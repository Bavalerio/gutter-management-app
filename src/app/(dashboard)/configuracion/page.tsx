export const dynamic = "force-dynamic";

import { TopBar } from "@/components/layout/TopBar";
import { getCurrentUser } from "@/modules/auth";
import { ConfiguracionClient } from "./ConfiguracionClient";

export default async function ConfiguracionPage() {
  const user = await getCurrentUser();
  return (
    <div>
      <TopBar title="Configuración" />
      <ConfiguracionClient user={user} />
    </div>
  );
}
