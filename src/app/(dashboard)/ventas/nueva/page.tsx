export const dynamic = "force-dynamic";
import { fetchItems } from "@/modules/inventory";
import { NuevaVentaForm } from "./NuevaVentaForm";
import { TopBar } from "@/components/layout/TopBar";

export default async function NuevaVentaPage() {
  const items = await fetchItems();
  return (
    <div>
      <TopBar title="Nueva Venta" />
      <NuevaVentaForm items={items} />
    </div>
  );
}
