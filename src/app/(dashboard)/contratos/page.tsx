export const dynamic = "force-dynamic";

import Link from "next/link";
import { Plus } from "lucide-react";
import { TopBar } from "@/components/layout/TopBar";
import { fetchContratos } from "@/modules/contratos";
import { ContratosClient } from "./ContratosClient";

export default async function ContratosPage() {
  const contratos = await fetchContratos();

  return (
    <div>
      <TopBar
        title="Contratos"
        action={
          <Link href="/contratos/nuevo" className="btn-primary flex items-center gap-2 text-sm">
            <Plus size={16} /> Nuevo contrato
          </Link>
        }
      />
      <ContratosClient contratos={contratos} />
    </div>
  );
}
