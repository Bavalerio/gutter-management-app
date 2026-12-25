"use client";

import { useState } from "react";
import useSWR from "swr";
import { useRouter } from "next/navigation";
import { Pencil, X, Check, ChevronDown, ChevronUp, Loader2, Plus, Ban, FileDown } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { formatCurrency, formatDate, paisLabel } from "@/lib/utils";
import type { Venta, VentaItem, VentaAuditLog, VentaEstado } from "@/modules/sales";
import { PHYSICAL_ITEM_TYPES } from "@/modules/sales/item-types";
import type { InventoryItem } from "@/modules/inventory/types";
import { useSavingAction } from "@/hooks/useSavingAction";
import { IconButton } from "@/components/ui/IconButton";
import { translateApiError } from "@/lib/error-i18n";

const ESTADO_COLORS: Record<VentaEstado, string> = {
  pendiente: "text-yellow-700 bg-yellow-50 border-yellow-200",
  pagada:    "text-green-700 bg-green-50 border-green-200",
  abono:     "text-blue-700 bg-blue-50 border-blue-200",
  anulada:   "text-red-600 bg-red-50 border-red-200",
};

// ── Motivo modal ──────────────────────────────────────────────────────────────
function MotivoModal({
  onConfirm,
  onCancel,
  saving,
}: {
  onConfirm: (m: string) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const t = useTranslations("ventas");
  const tc = useTranslations("common");
  const [motivo, setMotivo] = useState("");
  return (
    <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-[60] p-4 pb-20 md:pb-4">
      <div className="card w-full max-w-sm p-6 space-y-4 max-h-[80vh] overflow-y-auto">
        <h3 className="font-semibold text-gray-900">{t("motivoCambio")}</h3>
        <p className="text-sm text-gray-500">{t("motivoCambioDesc")}</p>
        <textarea
          className="input h-20 resize-none"
          placeholder="Ej: Error de digitación en precio original"
          value={motivo}
          onChange={e => setMotivo(e.target.value)}
          autoFocus
        />
        <div className="flex gap-2">
          <button onClick={onCancel} className="btn-secondary flex-1" disabled={saving}>{tc("cancelar")}</button>
          <button
            onClick={() => {
              if (!motivo.trim()) { toast.error(t("motivoRequerido")); return; }
              onConfirm(motivo.trim());
            }}
            className="btn-primary flex-1 inline-flex items-center justify-center gap-2"
            disabled={saving}
          >
            {saving && <Loader2 size={16} className="animate-spin" />}
            {saving ? tc("guardando") : tc("confirmar")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
interface Props {
  venta: Venta;
  auditLog: VentaAuditLog[];
}

export function VentaDetailClient({ venta: initial, auditLog: initialLog }: Props) {
  const t = useTranslations("ventas");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const ti = useTranslations("inventario");
  const router = useRouter();
  const [venta, setVenta]       = useState(initial);
  const [auditLog, setAuditLog] = useState(initialLog);
  const [showLog, setShowLog]   = useState(false);

  // Header edit state
  const [editingHeader, setEditingHeader] = useState(false);
  const [hCliente, setHCliente] = useState(venta.cliente_nombre ?? "");
  const [hTel, setHTel]         = useState(venta.cliente_tel ?? "");
  const [hNotas, setHNotas]     = useState(venta.notas ?? "");
  const { saving: savingHeader, run: runHeader } = useSavingAction();

  // Item price edit state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [newPrice, setNewPrice]           = useState("");
  const [pendingItemId, setPendingItemId] = useState<string | null>(null);
  const { saving: savingItemPrice, run: runItemPrice } = useSavingAction();

  // Estado change state
  const { saving: savingEstado, run: runEstado } = useSavingAction();

  // Proforma → factura conversion
  const { saving: converting, run: runConvert } = useSavingAction();
  const [showConvert, setShowConvert] = useState(false);
  const esProforma = venta.tipo === "proforma";

  // Add-line state
  const [showAddLine, setShowAddLine] = useState(false);
  const [addType, setAddType]         = useState("servicio");
  const [addItemId, setAddItemId]     = useState("");
  const addIsPhysical = (PHYSICAL_ITEM_TYPES as readonly string[]).includes(addType);
  const { data: stockData } = useSWR<{ items: InventoryItem[] }>(
    showAddLine && addIsPhysical ? "/api/inventario" : null,
    (url: string) => fetch(url).then(r => r.json()),
  );
  const stockOptions = (stockData?.items ?? []).filter(i => i.categoria === addType);
  const [addDesc, setAddDesc]         = useState("");
  const [addQty, setAddQty]           = useState("1");
  const [addPrice, setAddPrice]       = useState("");
  const { saving: savingLine, run: runLine } = useSavingAction();

  const campoLabels: Record<string, string> = {
    cliente_nombre:      t("campoLabels.cliente_nombre"),
    cliente_tel:         t("campoLabels.cliente_tel"),
    notas:               t("campoLabels.notas"),
    item_precio_unitario: t("campoLabels.item_precio_unitario"),
    item_agregado:       t("campoLabels.item_agregado"),
    anulada:             t("campoLabels.anulada"),
    estado:              t("campoLabels.estado"),
  };

  const estadoOptions: { value: VentaEstado; label: string }[] = [
    { value: "pendiente", label: t("estados.pendiente") },
    { value: "abono",     label: t("estados.abono") },
    { value: "pagada",    label: t("estados.pagada") },
  ];

  const itemTypes = [
    { value: "servicio",      label: t("itemTypes.servicio") },
    { value: "soldadura",     label: t("itemTypes.soldadura") },
    { value: "remodelacion",  label: t("itemTypes.remodelacion") },
    { value: "lamina",        label: t("itemTypes.lamina") },
    { value: "canoa",         label: t("itemTypes.canoa") },
    { value: "bajante",       label: t("itemTypes.bajante") },
    { value: "cumbrera",      label: t("itemTypes.cumbrera") },
    { value: "cono",          label: t("itemTypes.cono") },
    { value: "tornillo",      label: t("itemTypes.tornillo") },
    { value: "duretane",      label: t("itemTypes.duretane") },
    { value: "otro_material", label: t("itemTypes.otro_material") },
  ];

  async function changeEstado(estado: VentaEstado) {
    try {
      const res = await runEstado(() =>
        fetch(`/api/sales/${venta.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "estado", estado }),
        })
      );
      if (res.ok) {
        setVenta(v => ({ ...v, estado }));
        toast.success(t("estadoActualizado"));
        reloadAuditLog();
        router.refresh();
      } else {
        const j = await res.json();
        toast.error(translateApiError(te, j, t("errorCambiarEstado")));
      }
    } catch {
      toast.error(t("errorCambiarEstado"));
    }
  }

  async function convertToInvoice() {
    try {
      const res = await runConvert(() =>
        fetch(`/api/sales/${venta.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "convert" }),
        })
      );
      const j = await res.json();
      if (res.ok) {
        toast.success(t("proformaConvertida", { numero: j.numero_factura }));
        setShowConvert(false);
        await Promise.all([reloadVenta(), reloadAuditLog()]);
        router.refresh();
      } else {
        toast.error(translateApiError(te, j, t("errorConvertir")));
      }
    } catch {
      toast.error(t("errorConvertir"));
    }
  }

  async function reloadVenta() {
    const res = await fetch(`/api/sales/${venta.id}/detail`);
    if (res.ok) setVenta(await res.json());
  }

  async function reloadAuditLog() {
    const res = await fetch(`/api/sales/${venta.id}/audit`);
    if (res.ok) setAuditLog(await res.json());
  }

  async function saveHeader() {
    try {
      const res = await runHeader(() =>
        fetch(`/api/sales/${venta.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "header",
            changes: {
              cliente_nombre: hCliente.trim() || null,
              cliente_tel:    hTel.trim() || null,
              notas:          hNotas.trim() || null,
            },
          }),
        })
      );
      if (res.ok) {
        setVenta(v => ({
          ...v,
          cliente_nombre: hCliente.trim() || null,
          cliente_tel:    hTel.trim() || null,
          notas:          hNotas.trim() || null,
        }));
        setEditingHeader(false);
        toast.success(t("datosActualizados"));
        reloadAuditLog();
        router.refresh();
      } else {
        const j = await res.json();
        toast.error(translateApiError(te, j, t("errorGuardar")));
      }
    } catch {
      toast.error(t("errorGuardar"));
    }
  }

  async function saveItemPrice(motivo: string) {
    if (!pendingItemId) return;
    const price = parseFloat(newPrice);
    if (isNaN(price) || price < 0) { toast.error(t("precioInvalido")); return; }

    try {
      const res = await runItemPrice(() =>
        fetch(`/api/sales/${venta.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "item_price", item_id: pendingItemId, new_price: price, motivo }),
        })
      );

      if (res.ok) {
        setPendingItemId(null);
        setEditingItemId(null);
        await reloadVenta();
        toast.success(t("estadoActualizado"));
        reloadAuditLog();
        router.refresh();
      } else {
        const j = await res.json();
        toast.error(translateApiError(te, j, t("errorGuardar")));
      }
    } catch {
      toast.error(t("errorGuardar"));
    }
  }

  async function saveAddLine() {
    const qty   = parseFloat(addQty);
    const price = parseFloat(addPrice);
    if (addIsPhysical && !addItemId) { toast.error(t("articuloRequerido", { tipo: itemTypes.find(it => it.value === addType)?.label ?? addType })); return; }
    if (!addDesc.trim())           { toast.error(t("descRequerida")); return; }
    if (isNaN(qty)  || qty  <= 0)  { toast.error(t("cantInvalida")); return; }
    if (isNaN(price) || price < 0) { toast.error(t("precioInvalido")); return; }

    try {
      const res = await runLine(() =>
        fetch(`/api/sales/${venta.id}/items`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            item_type: addType,
            item_id: addIsPhysical ? addItemId : undefined,
            descripcion: addDesc.trim(),
            cantidad: qty,
            precio_unitario: price,
          }),
        })
      );

      if (res.ok) {
        await reloadVenta();
        reloadAuditLog();
        setShowAddLine(false);
        setAddDesc(""); setAddQty("1"); setAddPrice(""); setAddType("servicio"); setAddItemId("");
        toast.success(t("lineaAgregadaOk"));
        router.refresh();
      } else {
        const j = await res.json();
        toast.error(translateApiError(te, j, t("errorAgregarLinea")));
      }
    } catch {
      toast.error(t("errorAgregarLinea"));
    }
  }

  const items = venta.venta_items ?? [];

  return (
    <div className="space-y-5 max-w-2xl">

      {showConvert && (
        <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-[60] p-4 pb-20 md:pb-4">
          <div className="card w-full max-w-sm p-6 space-y-4">
            <h3 className="font-semibold text-gray-900">{t("convertirTitulo", { numero: venta.numero_factura })}</h3>
            <p className="text-sm text-gray-500">{t("convertirDesc")}</p>
            <div className="flex gap-2">
              <button onClick={() => setShowConvert(false)} className="btn-secondary flex-1" disabled={converting}>{tc("cancelar")}</button>
              <button onClick={convertToInvoice} className="btn-primary flex-1 inline-flex items-center justify-center gap-2" disabled={converting}>
                {converting && <Loader2 size={16} className="animate-spin" />}
                {t("convertirConfirmar")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Anulada banner ── */}
      {venta.anulada && (
        <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
          <Ban size={18} className="text-red-500 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-red-700">{esProforma ? t("proformaAnulada") : t("anulada")}</p>
            {venta.anulada_at && (
              <p className="text-xs text-red-500 mt-0.5">
                {new Date(venta.anulada_at).toLocaleString("es-CR")}
                {venta.anulada_motivo && ` — ${venta.anulada_motivo}`}
              </p>
            )}
          </div>
        </div>
      )}

      {/* ── Header card ── */}
      <div className="card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="font-mono font-bold text-primary-600 text-lg">{venta.numero_factura}</span>
            <span className="text-gray-400 text-sm ml-3">{formatDate(venta.fecha)}</span>
          </div>
          <div className="flex items-center gap-2">
            {esProforma && !venta.anulada && (
              <button onClick={() => setShowConvert(true)} className="btn-primary flex items-center gap-1.5 text-sm py-1.5">
                <Check size={13} /> {t("convertirEnFactura")}
              </button>
            )}
            <a
              href={`/api/sales/${venta.id}/pdf`}
              download
              className="btn-secondary flex items-center gap-1.5 text-sm py-1.5"
              title={tc("descargar") + " PDF"}
            >
              <FileDown size={13} /> PDF
            </a>
          {!venta.anulada && (
            !editingHeader ? (
              <button onClick={() => setEditingHeader(true)} className="btn-secondary flex items-center gap-1.5 text-sm py-1.5">
                <Pencil size={13} /> {t("editarDatos")}
              </button>
            ) : (
              <div className="flex gap-2">
                <IconButton label={tc("cancelar")} side="bottom" onClick={() => setEditingHeader(false)} className="btn-secondary p-1.5"><X size={14} /></IconButton>
                <button onClick={saveHeader} disabled={savingHeader} className="btn-primary flex items-center gap-1 text-sm py-1.5 px-3">
                  {savingHeader ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                  {savingHeader ? tc("guardando") : tc("guardar")}
                </button>
              </div>
            )
          )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <label className="label">{tc("cliente")}</label>
            {editingHeader && !venta.anulada
              ? <input className="input" value={hCliente} onChange={e => setHCliente(e.target.value)} placeholder={tc("nombre")} />
              : <p className="py-1 text-gray-700">{venta.cliente_nombre ?? <span className="text-gray-400">—</span>}</p>
            }
          </div>
          <div>
            <label className="label">{tc("telefono")}</label>
            {editingHeader && !venta.anulada
              ? <input className="input" value={hTel} onChange={e => setHTel(e.target.value)} placeholder="8888-0000" />
              : <p className="py-1 text-gray-700">{venta.cliente_tel ?? <span className="text-gray-400">—</span>}</p>
            }
          </div>
          <div>
            <label className="label">{tc("pais")}</label>
            <p className="py-1 text-gray-700">{paisLabel(venta.pais)}</p>
          </div>
          <div>
            <label className="label">{tc("moneda")}</label>
            <p className="py-1 text-gray-700">{venta.moneda}</p>
          </div>
          <div>
            <label className="label">{esProforma ? t("tipoDocumento") : t("estadoDePago")}</label>
            {esProforma && !venta.anulada ? (
              <span className="inline-flex text-xs font-medium border px-2 py-0.5 rounded-full text-amber-700 bg-amber-50 border-amber-200">
                {t("proformaSinPago")}
              </span>
            ) : !venta.anulada ? (
              <span className="inline-flex items-center gap-2 w-full">
                {savingEstado && <Loader2 size={14} className="animate-spin text-gray-400 shrink-0" />}
                <select
                  className={`input text-sm border font-medium ${ESTADO_COLORS[venta.estado]}`}
                  value={venta.estado}
                  disabled={savingEstado}
                  onChange={e => changeEstado(e.target.value as VentaEstado)}
                >
                  {estadoOptions.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </span>
            ) : (
              <span className={`inline-flex text-xs font-medium border px-2 py-0.5 rounded-full ${ESTADO_COLORS.anulada}`}>
                {t("estados.anulada")}
              </span>
            )}
          </div>
          <div className="col-span-2">
            <label className="label">{tc("notas")}</label>
            {editingHeader && !venta.anulada
              ? <textarea className="input h-16 resize-none" value={hNotas} onChange={e => setHNotas(e.target.value)} />
              : <p className="py-1 text-gray-700">{venta.notas ?? <span className="text-gray-400">—</span>}</p>
            }
          </div>
        </div>
      </div>

      {/* ── Items table ── */}
      <div className="card overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-medium text-gray-700">{t("artículos")}</h2>
            {!venta.anulada && (
              <p className="text-xs text-gray-400 mt-0.5">{t("clicEditarPrecio")}</p>
            )}
          </div>
          {!venta.anulada && (
            <button
              onClick={() => setShowAddLine(v => !v)}
              className="btn-secondary flex items-center gap-1.5 text-xs py-1.5"
            >
              <Plus size={12} /> {t("agregarLinea")}
            </button>
          )}
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">{tc("descripcion")}</th>
              <th className="text-right px-3 py-2 text-xs font-medium text-gray-500">{t("cantCorta")}</th>
              <th className="text-right px-3 py-2 text-xs font-medium text-gray-500">{t("precioUnit")}</th>
              <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">{tc("subtotal")}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item: VentaItem) => (
              <tr key={item.id} className="border-b border-gray-50">
                <td className="px-4 py-3 text-gray-800">{item.descripcion}</td>
                <td className="px-3 py-3 text-right text-gray-600">{item.cantidad}</td>
                <td className="px-3 py-3 text-right">
                  {!venta.anulada && editingItemId === item.id ? (
                    <div className="flex items-center gap-1 justify-end">
                      <input
                        type="number" min="0" step="0.01"
                        className="input w-28 text-right text-sm py-1"
                        value={newPrice}
                        onChange={e => setNewPrice(e.target.value)}
                        autoFocus
                      />
                      <IconButton label={tc("confirmar")} side="bottom" onClick={() => setPendingItemId(item.id)} className="p-1 text-green-600 hover:text-green-700"><Check size={14} /></IconButton>
                      <IconButton label={tc("cancelar")} side="bottom" onClick={() => setEditingItemId(null)} className="p-1 text-gray-400 hover:text-gray-600"><X size={14} /></IconButton>
                    </div>
                  ) : (
                    !venta.anulada ? (
                      <button
                        onClick={() => { setEditingItemId(item.id); setNewPrice(String(item.precio_unitario)); }}
                        className="text-right font-medium text-gray-800 hover:text-primary-600 hover:underline transition-colors"
                        title={t("clicEditarPrecio")}
                      >
                        {formatCurrency(item.precio_unitario, venta.moneda)}
                      </button>
                    ) : (
                      <span className="font-medium text-gray-800">
                        {formatCurrency(item.precio_unitario, venta.moneda)}
                      </span>
                    )
                  )}
                </td>
                <td className="px-4 py-3 text-right font-medium text-gray-900">
                  {formatCurrency(item.subtotal, venta.moneda)}
                </td>
              </tr>
            ))}

            {/* ── Add-line form row ── */}
            {showAddLine && !venta.anulada && (
              <tr className="border-b border-blue-100 bg-blue-50/40">
                <td className="px-3 py-2">
                  <div className="flex gap-1.5">
                    <select
                      className="input text-xs py-1 w-32"
                      value={addType}
                      onChange={e => { setAddType(e.target.value); setAddItemId(""); setAddDesc(""); setAddPrice(""); }}
                    >
                      {itemTypes.map(it => (
                        <option key={it.value} value={it.value}>{it.label}</option>
                      ))}
                    </select>
                    {addIsPhysical ? (
                      <select
                        className="input text-xs py-1 flex-1"
                        value={addItemId}
                        onChange={e => {
                          const found = stockOptions.find(o => o.id === e.target.value);
                          setAddItemId(e.target.value);
                          setAddDesc(found ? found.nombre : "");
                          // Inventory prices are in colones; only prefill when the invoice is in colones too.
                          setAddPrice(found && venta.moneda === "CRC" && found.precio != null ? String(found.precio) : "");
                        }}
                      >
                        <option value="">{t("seleccionarArticulo")}</option>
                        {stockOptions.map(o => (
                          <option key={o.id} value={o.id}>{o.nombre} — {o.cantidad} {ti("disponible")}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        className="input text-xs py-1 flex-1"
                        placeholder={tc("descripcion")}
                        value={addDesc}
                        onChange={e => setAddDesc(e.target.value)}
                      />
                    )}
                  </div>
                </td>
                <td className="px-3 py-2">
                  <input
                    type="number" min="0.01" step="0.01"
                    className="input text-xs py-1 w-20 text-right"
                    placeholder="1"
                    value={addQty}
                    onChange={e => setAddQty(e.target.value)}
                  />
                </td>
                <td className="px-3 py-2">
                  <input
                    type="number" min="0" step="0.01"
                    className="input text-xs py-1 w-28 text-right"
                    placeholder="0.00"
                    value={addPrice}
                    onChange={e => setAddPrice(e.target.value)}
                  />
                </td>
                <td className="px-3 py-2 text-right">
                  <div className="flex items-center gap-1 justify-end">
                    <IconButton
                      label={savingLine ? tc("guardando") : tc("guardar")}
                      side="top"
                      onClick={saveAddLine}
                      disabled={savingLine}
                      className="p-1.5 text-green-600 hover:text-green-700 disabled:opacity-50"
                    >
                      {savingLine ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                    </IconButton>
                    <IconButton
                      label={tc("cancelar")}
                      side="top"
                      onClick={() => { setShowAddLine(false); setAddDesc(""); setAddQty("1"); setAddPrice(""); setAddItemId(""); }}
                      className="p-1.5 text-gray-400 hover:text-gray-600"
                      disabled={savingLine}
                    >
                      <X size={15} />
                    </IconButton>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="bg-gray-50 border-t border-gray-200">
              <td colSpan={3} className="px-4 py-3 text-sm font-semibold text-gray-700 text-right">{tc("total")}</td>
              <td className="px-4 py-3 text-right text-base font-bold text-gray-900">
                {formatCurrency(venta.total, venta.moneda)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* ── Audit log ── */}
      <div className="card overflow-hidden">
        <button
          onClick={() => setShowLog(v => !v)}
          className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          <span>
            {t("historialCambios")}
            {auditLog.length > 0 && (
              <span className="ml-1 text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full">{auditLog.length}</span>
            )}
          </span>
          {showLog ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>

        {showLog && (
          auditLog.length === 0 ? (
            <p className="px-4 py-4 text-sm text-gray-400">{t("sinModificaciones")}</p>
          ) : (
            <div className="divide-y divide-gray-50">
              {auditLog.map(log => (
                <div key={log.id} className="px-4 py-3 text-sm">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium text-gray-700">
                      {log.profiles?.full_name ?? t("usuarioDesconocido")}
                    </span>
                    <span className="text-xs text-gray-400">
                      {new Date(log.modificado_at).toLocaleString("es-CR")}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500 space-y-0.5">
                    <div>
                      <span className="font-medium">{campoLabels[log.campo] ?? log.campo}:</span>{" "}
                      {log.campo === "item_agregado" || log.campo === "anulada" ? (
                        <span className="text-gray-700">{log.valor_nuevo ?? "—"}</span>
                      ) : (
                        <>
                          <span className="line-through text-red-500">{log.valor_anterior ?? "—"}</span>
                          {" → "}
                          <span className="text-green-600">{log.valor_nuevo ?? "—"}</span>
                        </>
                      )}
                    </div>
                    {log.motivo && (
                      <div className="text-gray-400 italic">{t("motivoLabel")}: {log.motivo}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>

      {/* ── Motivo modal ── */}
      {pendingItemId && (
        <MotivoModal
          onConfirm={saveItemPrice}
          onCancel={() => setPendingItemId(null)}
          saving={savingItemPrice}
        />
      )}
    </div>
  );
}
