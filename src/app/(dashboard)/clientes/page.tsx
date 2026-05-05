export const dynamic = "force-dynamic";

import Link from "next/link";
import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { TopBar } from "@/components/layout/TopBar";
import { fetchClientes } from "@/modules/clientes";
import { ClientesClient } from "./ClientesClient";

export default async function ClientesPage() {
  const [clientes, t] = await Promise.all([
    fetchClientes(),
    getTranslations("clientes"),
  ]);

  return (
    <div>
      <TopBar
        title={t("title")}
        action={
          <Link href="/clientes/nuevo" className="btn-primary flex items-center gap-2 text-sm">
            <Plus size={16} /> {t("nuevo")}
          </Link>
        }
      />
      <ClientesClient clientes={clientes} />
    </div>
  );
}
