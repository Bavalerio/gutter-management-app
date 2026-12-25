export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import { TopBar } from "@/components/layout/TopBar";
import { BackLink } from "@/components/layout/BackLink";
import { getClienteById } from "@/modules/clientes";
import { ClienteDetailClient } from "./ClienteDetailClient";

export default async function ClienteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cliente = await getClienteById(id);
  if (!cliente) notFound();

  return (
    <div>
      <TopBar title={cliente.nombre} action={<BackLink href="/clientes" />} />
      <ClienteDetailClient cliente={cliente} />
    </div>
  );
}
