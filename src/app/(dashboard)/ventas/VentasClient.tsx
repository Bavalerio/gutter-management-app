"use client";

import { useState, useTransition } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { Ban, Search, X } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { formatCurrency, formatDate, paisLabel } from "@/lib/utils";
import type { Venta, SaleFilters, VentaEstado } from "@/modules/sales";
import { translateApiError } from "@/lib/error-i18n";

// ── Estado badge ──────────────────────────────────────────────────────────────
const ESTADO_CLS: Record<VentaEstado, string> = {
  pendiente: "text-yellow-700 bg-yellow-50 border-yellow-200",
  pagada:    "text-green-700 bg-green-50 border-green-200",
  abono:     "text-blue-700 bg-blue-50 border-blue-200",
  anulada:   "text-red-600 bg-red-50 border-red-200",
};

function EstadoBadge({ estado }: { estado: VentaEstado }) {
  const t = useTranslations("ventas");
  const cls = ESTADO_CLS[estado] ?? ESTADO_CLS.pendiente;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium border px-2 py-0.5 rounded-full ${cls}`}>
      {estado === "anulada" && <Ban size={10} />}
      {t(`estados.${estado}`)}
    </span>
  );
}

// ── Filter bar ────────────────────────────────────────────────────────────────
function FilterBar({ filters }: { filters: SaleFilters }) {
  const t = useTranslations("ventas");
  const tc = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();

  const [desde,  setDesde]  = useState(filters.desde  ?? "");
  const [hasta,  setHasta]  = useState(filters.hasta  ?? "");
  const [estado, setEstado] = useState(filters.estado ?? "");
  const [pais,   setPais]   = useState(filters.pais   ?? "");
  const [q,      setQ]      = useState(filters.q      ?? "");

  function apply(overrides: Partial<{ desde: string; hasta: string; estado: string; pais: string; q: string }> = {}) {
    const vals = { desde, hasta, estado, pais, q, ...overrides };
    const sp = new URLSearchParams();
    if (vals.desde)  sp.set("desde",  vals.desde);
    if (vals.hasta)  sp.set("hasta",  vals.hasta);
    if (vals.estado) sp.set("estado", vals.estado);
    if (vals.pais)   sp.set("pais",   vals.pais);
    if (vals.q)      sp.set("q",      vals.q);
    startTransition(() => router.push(`${pathname}?${sp.toString()}`));
  }

  function clear() {
    setDesde(""); setHasta(""); setEstado(""); setPais(""); setQ("");
    startTransition(() => router.push(pathname));
  }

  const hasFilters = desde || hasta || estado || pais || q;

  return (
    <div className="card p-3 mb-4 flex flex-wrap gap-2 items-end">
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">{tc("desde")}</label>
        <input
          type="date"
          className="input text-sm h-9 px-2"
          value={desde}
          onChange={e => setDesde(e.target.value)}
          onBlur={() => apply({ desde })}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">{tc("hasta")}</label>
        <input
          type="date"
          className="input text-sm h-9 px-2"
          value={hasta}
          onChange={e => setHasta(e.target.value)}
          onBlur={() => apply({ hasta })}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">{tc("estado")}</label>
        <select
          className="input text-sm h-9 px-2"
          value={estado}
          onChange={e => { setEstado(e.target.value); apply({ estado: e.target.value }); }}
        >
          <option value="">{tc("todos")}</option>
          <option value="pendiente">{t("estados.pendiente")}</option>
          <option value="pagada">{t("estados.pagada")}</option>
          <option value="abono">{t("estados.abono")}</option>
          <option value="anulada">{t("estados.anulada")}</option>
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">{tc("pais")}</label>
        <select
          className="input text-sm h-9 px-2"
          value={pais}
          onChange={e => { setPais(e.target.value); apply({ pais: e.target.value }); }}
        >
          <option value="">{tc("todos")}</option>
          <option value="CR">{tc("costaRica")}</option>
          <option value="PA">{tc("panama")}</option>
        </select>
      </div>
      <div className="flex flex-col gap-1 flex-1 min-w-[160px]">
        <label className="text-xs text-gray-500 font-medium">{tc("buscarLabel")}</label>
        <div className="relative">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            className="input text-sm h-9 pl-7 pr-2"
            placeholder={t("clienteOFactura")}
            value={q}
            onChange={e => setQ(e.target.value)}
            onKeyDown={e => e.key === "Enter" && apply({ q })}
          />
        </div>
      </div>
      <div className="flex gap-2 items-end">
        <button onClick={() => apply()} className="btn-primary h-9 px-3 text-sm">
          {tc("filtrar")}
        </button>
        {hasFilters && (
          <button onClick={clear} className="btn-secondary h-9 px-3 text-sm flex items-center gap-1">
            <X size={14} /> {tc("limpiar")}
          </button>
        )}
      </div>
    </div>
  );
}

// ── Void modal ────────────────────────────────────────────────────────────────
function AnularModal({
  factura,
  esProforma,
  onConfirm,
  onCancel,
}: {
  factura: string;
  esProforma: boolean;
  onConfirm: (motivo: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("ventas");
  const tc = useTranslations("common");
  const [motivo, setMotivo] = useState("");
  return (
    <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-[60] p-4 pb-20 md:pb-4">
      <div className="card w-full max-w-sm p-6 space-y-4 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center gap-2">
          <Ban size={18} className="text-red-500" />
          <h3 className="font-semibold text-gray-900">{t(esProforma ? "anularProforma" : "anularFactura", { numero: factura })}</h3>
        </div>
        <p className="text-sm text-gray-500">
          {t(esProforma ? "anularProformaAdvertencia" : "anularAdvertencia")}
        </p>
        <div>
          <label className="label">{t("motivoRequeridoLabel")}</label>
          <textarea
            className="input h-20 resize-none"
            placeholder={t("motivoPlaceholder")}
            value={motivo}
            onChange={e => setMotivo(e.target.value)}
            autoFocus
          />
        </div>
        <div className="flex gap-2">
          <button onClick={onCancel} className="btn-secondary flex-1">
            {tc("cancelar")}
          </button>
          <button
            onClick={() => {
              if (!motivo.trim()) { toast.error(t("motivoObligatorio")); return; }
              onConfirm(motivo.trim());
            }}
            className="flex-1 px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:brightness-90 transition-colors"
          >
            {t("confirmarAnulacion")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export function VentasClient({ ventas, filters }: { ventas: Venta[]; filters: SaleFilters }) {
  const t = useTranslations("ventas");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const router = useRouter();
  const [voidTarget, setVoidTarget] = useState<Venta | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleVoid(motivo: string) {
    if (!voidTarget) return;
    setLoading(true);
    const res = await fetch(`/api/sales/${voidTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "void", motivo }),
    });
    setLoading(false);
    setVoidTarget(null);

    if (res.ok) {
      toast.success(t(voidTarget.tipo === "proforma" ? "proformaAnulada" : "facturaAnulada", { numero: voidTarget.numero_factura }));
      router.refresh();
    } else {
      const j = await res.json();
      toast.error(translateApiError(te, j, t("errorAnular")));
    }
  }

  return (
    <>
      <FilterBar filters={filters} />

      {ventas.length === 0 ? (
        <div className="card p-12 text-center text-gray-400 text-sm">
          {t("sinVentasFiltros")}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  {[t("numeroFactura"), t("tipo"), tc("fecha"), tc("cliente"), tc("pais"), tc("total"), tc("moneda"), tc("estado"), ""].map(h => (
                    <th
                      key={h}
                      className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide bg-gray-50 border-b border-gray-200"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ventas.map(v => (
                  <tr
                    key={v.id}
                    className={`border-b border-gray-100 ${v.anulada ? "opacity-50" : "hover:bg-gray-50"}`}
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/ventas/${v.id}`}
                        className="font-mono font-medium text-primary-600 hover:underline"
                      >
                        {v.numero_factura}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${
                        v.tipo === "proforma"
                          ? "text-purple-700 bg-purple-50 border-purple-200"
                          : "text-gray-600 bg-gray-50 border-gray-200"
                      }`}>
                        {v.tipo === "proforma" ? t("proforma") : t("factura")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      <Link href={`/ventas/${v.id}`} className="block">{formatDate(v.fecha)}</Link>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/ventas/${v.id}`} className="block">
                        {v.cliente_nombre ?? <span className="text-gray-400">—</span>}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      <Link href={`/ventas/${v.id}`} className="block">{paisLabel(v.pais)}</Link>
                    </td>
                    <td className="px-4 py-3 font-semibold text-gray-900">
                      <Link href={`/ventas/${v.id}`} className="block">
                        {formatCurrency(v.total, v.moneda)}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className="badge-success">{v.moneda}</span>
                    </td>
                    <td className="px-4 py-3">
                      <EstadoBadge estado={v.estado} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!v.anulada && (
                        <button
                          onClick={() => setVoidTarget(v)}
                          className="text-xs text-red-500 hover:text-red-700 hover:underline transition-colors"
                          title={t(v.tipo === "proforma" ? "anularProforma" : "anularFactura", { numero: v.numero_factura })}
                        >
                          {t("anular")}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {voidTarget && (
        <AnularModal
          factura={voidTarget.numero_factura}
          esProforma={voidTarget.tipo === "proforma"}
          onConfirm={loading ? () => {} : handleVoid}
          onCancel={() => setVoidTarget(null)}
        />
      )}
    </>
  );
}
