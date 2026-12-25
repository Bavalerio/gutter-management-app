"use client";

import { useState } from "react";
import Link from "next/link";
import { FileDown, Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import type { Contrato, ContratoEstado } from "@/modules/contratos";
import { Tooltip } from "@/components/ui/Tooltip";
import { useSavingAction } from "@/hooks/useSavingAction";
import { translateApiError } from "@/lib/error-i18n";

const ESTADO_COLORS: Record<ContratoEstado, string> = {
  borrador:  "text-yellow-700 bg-yellow-50 border-yellow-200",
  firmado:   "text-green-700 bg-green-50 border-green-200",
  cancelado: "text-red-600 bg-red-50 border-red-200",
};

function formatMoney(amount: number, moneda: string) {
  if (moneda === "CRC") return `₡${amount.toLocaleString("es-CR", { maximumFractionDigits: 0 })}`;
  return `$${amount.toFixed(2)}`;
}

export function ContratosClient({ contratos: initial, isAdmin }: { contratos: Contrato[]; isAdmin: boolean }) {
  const t = useTranslations("contratos");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const [contratos, setContratos] = useState(initial);
  // Tracks every row currently saving, not just the last one - two rows can
  // be mid-save independently, and one finishing must not clear the other's
  // disabled/spinner state.
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());
  const { run } = useSavingAction();

  async function changeEstado(id: string, estado: ContratoEstado) {
    setSavingIds(prev => new Set(prev).add(id));
    try {
      const res = await run(() =>
        fetch(`/api/contratos/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ estado }),
        })
      );
      if (res.ok) {
        setContratos(cs => cs.map(c => c.id === id ? { ...c, estado } : c));
        toast.success(t("estadoActualizado"));
      } else {
        toast.error(translateApiError(te, await res.json().catch(() => null), t("errorActualizarEstado")));
      }
    } finally {
      setSavingIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  if (contratos.length === 0) {
    return (
      <div className="card p-12 text-center text-gray-400 text-sm">
        {t("sinContratos")}{" "}
        <Link href="/contratos/nuevo" className="text-primary-600 underline">
          {t("crearPrimero")}
        </Link>
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              {[t("numero"), tc("cliente"), tc("descripcion"), tc("monto"), tc("estado"), ""].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide bg-gray-50 border-b border-gray-200">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {contratos.map(c => (
              <tr key={c.id} className="border-b border-gray-100 hover:bg-gray-50">
                <td className="px-4 py-3 font-mono text-xs text-primary-600">{c.numero}</td>
                <td className="px-4 py-3">
                  <div className="font-medium text-gray-800">{c.cliente_nombre}</div>
                  {c.cliente_id_numero && (
                    <div className="text-xs text-gray-400">{c.cliente_id_tipo?.toUpperCase()} {c.cliente_id_numero}</div>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-600 max-w-xs truncate">{c.descripcion}</td>
                <td className="px-4 py-3 text-gray-800 font-medium">{formatMoney(c.monto, c.moneda)}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-2">
                    {savingIds.has(c.id) && <Loader2 size={14} className="animate-spin text-gray-400" />}
                    <select
                      className={`text-xs font-medium border px-2 py-1 rounded-full focus:outline-none ${ESTADO_COLORS[c.estado]}`}
                      value={c.estado}
                      disabled={savingIds.has(c.id) || (c.estado === "firmado" && !isAdmin)}
                      title={c.estado === "firmado" && !isAdmin ? t("soloAdminFirmado") : undefined}
                      onChange={e => changeEstado(c.id, e.target.value as ContratoEstado)}
                    >
                      {(["borrador", "firmado", "cancelado"] as ContratoEstado[]).map(e => (
                        <option key={e} value={e}>{t(`estados.${e}`)}</option>
                      ))}
                    </select>
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <span className="inline-flex items-center gap-3">
                  {c.estado === "borrador" && (
                    <Tooltip label={t("editarContrato", { numero: c.numero })}>
                      <Link
                        href={`/contratos/${c.id}/editar`}
                        aria-label={t("editarContrato", { numero: c.numero })}
                        className="p-1 text-gray-400 hover:text-primary-600 transition-colors"
                      >
                        <Pencil size={14} />
                      </Link>
                    </Tooltip>
                  )}
                  <a
                    href={`/api/contratos/${c.id}/pdf`}
                    download
                    className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-primary-600 transition-colors"
                    title={tc("descargar")}
                  >
                    <FileDown size={14} /> PDF
                  </a>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
