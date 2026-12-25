export const dynamic = "force-dynamic";

import Link from "next/link";
import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { TopBar } from "@/components/layout/TopBar";
import { fetchContratos } from "@/modules/contratos";
import { getCurrentUser } from "@/modules/auth";
import { ContratosClient } from "./ContratosClient";

export default async function ContratosPage() {
  const [contratos, t, user] = await Promise.all([
    fetchContratos(),
    getTranslations("contratos"),
    getCurrentUser(),
  ]);

  return (
    <div>
      <TopBar
        title={t("title")}
        action={
          <Link href="/contratos/nuevo" className="btn-primary flex items-center gap-2 text-sm">
            <Plus size={16} /> {t("nuevo")}
          </Link>
        }
      />
      <ContratosClient contratos={contratos} isAdmin={user.role === "admin"} />
    </div>
  );
}
