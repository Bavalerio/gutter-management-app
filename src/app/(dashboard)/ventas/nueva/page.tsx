export const dynamic = "force-dynamic";

import {
  getLaminas, getTornillos, getDuretanes,
  getCanoas, getBajantes, getCumbreras, getConos, getOtrosMateriales,
} from "@/modules/inventory";
import { NuevaVentaForm } from "./NuevaVentaForm";
import { TopBar } from "@/components/layout/TopBar";

export default async function NuevaVentaPage() {
  const [laminas, tornillos, duretanes, canoas, bajantes, cumbreras, conos, otros] = await Promise.all([
    getLaminas(), getTornillos(), getDuretanes(),
    getCanoas(), getBajantes(), getCumbreras(), getConos(), getOtrosMateriales(),
  ]);

  return (
    <div>
      <TopBar title="Nueva Venta" />
      <NuevaVentaForm
        laminas={laminas} tornillos={tornillos} duretanes={duretanes}
        canoas={canoas} bajantes={bajantes} cumbreras={cumbreras}
        conos={conos} otros={otros}
      />
    </div>
  );
}
