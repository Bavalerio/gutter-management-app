export const dynamic = "force-dynamic";

import { TopBar } from "@/components/layout/TopBar";
import { NuevoContratoForm } from "./NuevoContratoForm";

export default function NuevoContratoPage() {
  return (
    <div>
      <TopBar title="Nuevo contrato" />
      <NuevoContratoForm />
    </div>
  );
}
