import { getTranslations } from "next-intl/server";
import type { ContratoAuditEntry } from "@/modules/contratos";

const TZ = "America/Costa_Rica";

export async function ContratoHistorial({ entries }: { entries: ContratoAuditEntry[] }) {
  const t = await getTranslations("contratos");

  const label = (campo: string) => (t.has(`campoLabels.${campo}`) ? t(`campoLabels.${campo}`) : campo);
  const value = (campo: string, v: string | null) => {
    if (v === null) return "—";
    return campo === "estado" && t.has(`estados.${v}`) ? t(`estados.${v}`) : v;
  };

  return (
    <div className="card p-5 max-w-xl mt-6">
      <h2 className="font-medium text-gray-700 text-sm mb-3">{t("historialCambios")}</h2>
      {entries.length === 0 ? (
        <p className="text-sm text-gray-400">{t("sinCambios")}</p>
      ) : (
        <ul className="space-y-3">
          {entries.map(e => (
            <li key={e.id} className="text-sm border-b border-gray-100 last:border-0 pb-3 last:pb-0">
              <div className="flex justify-between gap-3 text-xs text-gray-400">
                <span>{e.profiles?.full_name ?? t("usuarioDesconocido")}</span>
                <span>{new Date(e.modificado_at).toLocaleString("es-CR", { timeZone: TZ })}</span>
              </div>
              <div className="text-gray-700 mt-0.5">
                <span className="font-medium">{label(e.campo)}:</span>{" "}
                <span className="text-gray-400 line-through">{value(e.campo, e.valor_anterior)}</span>
                {" → "}
                <span>{value(e.campo, e.valor_nuevo)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
