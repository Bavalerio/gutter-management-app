export const dynamic = "force-dynamic";

import {
  getLaminas, getTornillos, getDuretanes, getHerramientas,
  getCanoas, getBajantes, getCumbreras, getConos, getOtrosMateriales,
} from "@/modules/inventory";
import { getTranslations } from "next-intl/server";
import { TopBar } from "@/components/layout/TopBar";
import { InventarioClient } from "./InventarioClient";

export default async function InventarioPage() {
  const t = await getTranslations("inventario");
  const [laminas, tornillos, duretanes, herramientas, canoas, bajantes, cumbreras, conos, otros] = await Promise.all([
    getLaminas(), getTornillos(), getDuretanes(), getHerramientas(),
    getCanoas(), getBajantes(), getCumbreras(), getConos(), getOtrosMateriales(),
  ]);

  return (
    <div>
      <TopBar title={t("title")} />
      <InventarioClient
        initialLaminas={laminas}
        initialTornillos={tornillos}
        initialDuretanes={duretanes}
        initialHerramientas={herramientas}
        initialCanoas={canoas}
        initialBajantes={bajantes}
        initialCumbreras={cumbreras}
        initialConos={conos}
        initialOtros={otros}
      />
    </div>
  );
}
