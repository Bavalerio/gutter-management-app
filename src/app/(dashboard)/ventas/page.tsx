export const dynamic = "force-dynamic";

import Link from "next/link";
import { Plus } from "lucide-react";
import { getSales } from "@/modules/sales";
import { TopBar } from "@/components/layout/TopBar";
import { VentasClient } from "./VentasClient";

export default async function VentasPage() {
  const ventas = await getSales();

  return (
    <div>
      <TopBar
        title="Ventas"
        action={
          <Link href="/ventas/nueva" className="btn-primary flex items-center gap-2 text-sm">
            <Plus size={16} /> Nueva venta
          </Link>
        }
      />
      <VentasClient ventas={ventas} />
    </div>
  );
}
