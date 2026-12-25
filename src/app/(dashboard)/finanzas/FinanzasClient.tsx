"use client";

import { useState, useTransition } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Loader2, Plus, X, Search } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { formatCurrency, formatDate, paisLabel, cn } from "@/lib/utils";
import type { Transaction, FinanceFilters } from "@/modules/finance";
import type { Moneda, Pais } from "@/modules/sales";
import { useSavingAction } from "@/hooks/useSavingAction";
import { IconButton } from "@/components/ui/IconButton";
import { translateApiError } from "@/lib/error-i18n";

// ── Filter bar ────────────────────────────────────────────────────────────────
function FilterBar({ filters }: { filters: FinanceFilters }) {
  const t = useTranslations("finanzas");
  const tc = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();

  const [desde,  setDesde]  = useState(filters.desde ?? "");
  const [hasta,  setHasta]  = useState(filters.hasta ?? "");
  const [tipo,   setTipo]   = useState(filters.tipo  ?? "");
  const [pais,   setPais]   = useState(filters.pais  ?? "");
  const [q,      setQ]      = useState(filters.q     ?? "");

  function apply(overrides: Record<string, string> = {}) {
    const vals = { desde, hasta, tipo, pais, q, ...overrides };
    const sp = new URLSearchParams();
    if (vals.desde) sp.set("desde", vals.desde);
    if (vals.hasta) sp.set("hasta", vals.hasta);
    if (vals.tipo)  sp.set("tipo",  vals.tipo);
    if (vals.pais)  sp.set("pais",  vals.pais);
    if (vals.q)     sp.set("q",     vals.q);
    startTransition(() => router.push(`${pathname}?${sp.toString()}`));
  }

  function clear() {
    setDesde(""); setHasta(""); setTipo(""); setPais(""); setQ("");
    startTransition(() => router.push(pathname));
  }

  const hasFilters = desde || hasta || tipo || pais || q;

  return (
    <div className="card p-3 mb-4 flex flex-wrap gap-2 items-end">
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">{tc("desde")}</label>
        <input type="date" className="input text-sm h-9 px-2" value={desde}
          onChange={e => setDesde(e.target.value)} onBlur={() => apply({ desde })} />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">{tc("hasta")}</label>
        <input type="date" className="input text-sm h-9 px-2" value={hasta}
          onChange={e => setHasta(e.target.value)} onBlur={() => apply({ hasta })} />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">{tc("tipo")}</label>
        <select className="input text-sm h-9 px-2" value={tipo}
          onChange={e => { setTipo(e.target.value); apply({ tipo: e.target.value }); }}>
          <option value="">{tc("todos")}</option>
          <option value="ingreso">{t("ingreso")}</option>
          <option value="egreso">{t("egreso")}</option>
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-gray-500 font-medium">{tc("pais")}</label>
        <select className="input text-sm h-9 px-2" value={pais}
          onChange={e => { setPais(e.target.value); apply({ pais: e.target.value }); }}>
          <option value="">{tc("todos")}</option>
          <option value="CR">{tc("costaRica")}</option>
          <option value="PA">{tc("panama")}</option>
        </select>
      </div>
      <div className="flex flex-col gap-1 flex-1 min-w-[140px]">
        <label className="text-xs text-gray-500 font-medium">{tc("buscarLabel")}</label>
        <div className="relative">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="text" className="input text-sm h-9 pl-7 pr-2" placeholder={tc("buscar")}
            value={q} onChange={e => setQ(e.target.value)}
            onKeyDown={e => e.key === "Enter" && apply({ q })} />
        </div>
      </div>
      <div className="flex gap-2 items-end">
        <button onClick={() => apply()} className="btn-primary h-9 px-3 text-sm">{tc("filtrar")}</button>
        {hasFilters && (
          <button onClick={clear} className="btn-secondary h-9 px-3 text-sm flex items-center gap-1">
            <X size={14} /> {tc("limpiar")}
          </button>
        )}
      </div>
    </div>
  );
}

interface Props {
  transactions: Transaction[];
  userId: string;
  filters: FinanceFilters;
}

export function FinanzasClient({ transactions, userId, filters }: Props) {
  const t = useTranslations("finanzas");
  const tc = useTranslations("common");
  const router = useRouter();
  const [showModal, setShowModal] = useState(false);

  void userId;

  return (
    <div>
      <FilterBar filters={filters} />
      <div className="flex justify-end mb-4">
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2 text-sm">
          <Plus size={16} /> {t("registrarMovimiento")}
        </button>
      </div>

      {transactions.length === 0 ? (
        <div className="card p-12 text-center text-gray-400 text-sm">
          {t("sinTransacciones")}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  {[tc("fecha"), tc("tipo"), tc("descripcion"), t("categoria"), tc("pais"), tc("monto")].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide bg-gray-50 border-b border-gray-200">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {transactions.map(tx => (
                  <tr key={tx.id} className="hover:bg-gray-50 border-b border-gray-100">
                    <td className="px-4 py-3 text-gray-600">{formatDate(tx.fecha)}</td>
                    <td className="px-4 py-3">
                      <span className={tx.tipo === "ingreso" ? "badge-success" : "badge-danger"}>
                        {tx.tipo === "ingreso" ? t("ingreso") : t("egreso")}
                      </span>
                    </td>
                    <td className="px-4 py-3">{tx.descripcion}</td>
                    <td className="px-4 py-3 text-gray-500">{tx.categoria ?? "—"}</td>
                    <td className="px-4 py-3 text-gray-500">{paisLabel(tx.pais)}</td>
                    <td className={cn("px-4 py-3 font-semibold", tx.tipo === "ingreso" ? "text-green-700" : "text-red-600")}>
                      {tx.tipo === "egreso" ? "-" : "+"}{formatCurrency(tx.monto, tx.moneda)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <TransactionModal onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); router.refresh(); }} />
      )}
    </div>
  );
}

function TransactionModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const t = useTranslations("finanzas");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const { saving, run } = useSavingAction();
  const [tipo, setTipo] = useState<"ingreso" | "egreso">("egreso");
  const [monto, setMonto] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [categoria, setCategoria] = useState("");
  const [moneda, setMoneda] = useState<Moneda>("CRC");
  const [pais, setPais] = useState<Pais>("CR");

  const egresoCategorias = ["Materiales", "Combustible", "Herramientas", "Transporte", "Alimentación", "Otro"];
  const ingresoCategorias = ["Servicio instalación", "Venta directa", "Anticipo", "Otro"];
  const categorias = tipo === "egreso" ? egresoCategorias : ingresoCategorias;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!monto || !descripcion) return;

    try {
      const res = await run(() =>
        fetch("/api/finance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tipo, monto: parseFloat(monto), descripcion, categoria: categoria || undefined, moneda, pais }),
        })
      );

      if (res.ok) {
        toast.success(t("movimientoRegistrado"));
        onSaved();
      } else {
        const j = await res.json();
        toast.error(translateApiError(te, j, tc("errorGuardar")));
      }
    } catch {
      toast.error(tc("errorGuardar"));
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-[60] p-4 pb-20 md:pb-4">
      <div className="card w-full max-w-sm p-6 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-900">{t("registrarMovimiento")}</h2>
          <IconButton label={tc("cerrar")} side="bottom" onClick={onClose} disabled={saving}><X size={18} className="text-gray-400" /></IconButton>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">{tc("tipo")}</label>
            <div className="flex gap-2">
              {(["egreso", "ingreso"] as const).map(tp => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setTipo(tp)}
                  className={cn(
                    "flex-1 py-2 rounded-lg border text-sm font-medium transition-colors",
                    tipo === tp
                      ? tp === "egreso" ? "bg-red-50 border-red-300 text-red-700" : "bg-green-50 border-green-300 text-green-700"
                      : "border-gray-200 text-gray-500"
                  )}
                >
                  {tp === "egreso" ? t("egreso") : t("ingreso")}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">{tc("monto")}</label>
            <input type="number" step="0.01" min="0.01" className="input" value={monto} onChange={e => setMonto(e.target.value)} required />
          </div>

          <div>
            <label className="label">{tc("descripcion")}</label>
            <input className="input" value={descripcion} onChange={e => setDescripcion(e.target.value)} placeholder="Compra de tornillos…" required />
          </div>

          <div>
            <label className="label">{t("categoria")}</label>
            <select className="input" value={categoria} onChange={e => setCategoria(e.target.value)}>
              <option value="">{t("sinCategoria")}</option>
              {categorias.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">{tc("pais")}</label>
              <select className="input" value={pais} onChange={e => setPais(e.target.value as Pais)}>
                <option value="CR">{tc("costaRica")}</option>
                <option value="PA">{tc("panama")}</option>
              </select>
            </div>
            <div>
              <label className="label">{tc("moneda")}</label>
              <select className="input" value={moneda} onChange={e => setMoneda(e.target.value as Moneda)}>
                <option value="CRC">₡ CRC</option>
                <option value="USD">$ USD</option>
              </select>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1" disabled={saving}>{tc("cancelar")}</button>
            <button type="submit" className="btn-primary flex-1 inline-flex items-center justify-center gap-2" disabled={saving}>
              {saving && <Loader2 size={16} className="animate-spin" />}
              {saving ? tc("guardando") : t("registrar")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
