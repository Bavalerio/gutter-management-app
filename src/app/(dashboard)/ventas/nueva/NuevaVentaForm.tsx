"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2, Search, X } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { formatCurrency, cn } from "@/lib/utils";
import { crcToUsd } from "@/lib/exchange-rate";
import type { InventoryItem, InventoryItemType } from "@/modules/inventory";
import type { CreateVentaItemInput, Moneda, Pais, VentaTipo } from "@/modules/sales";
import type { Cliente } from "@/modules/clientes";
import { useSavingAction } from "@/hooks/useSavingAction";
import { IconButton } from "@/components/ui/IconButton";
import { translateApiError } from "@/lib/error-i18n";

// ── Types ─────────────────────────────────────────────────────────────────────

type PhysicalType = Exclude<InventoryItemType, "herramienta">;
type ServiceType  = "soldadura" | "remodelacion" | "servicio";
type LineItemType = PhysicalType | ServiceType;

interface LineItem {
  key: number;
  item_type: LineItemType;
  item_id: string;
  descripcion: string;
  cantidad: number;
  precio_unitario: number;
  precio_crc?: number;
  sol_materiales?: number;
  sol_mano_obra?: number;
  sol_pintura?: number;
  sol_otros?: number;
}

interface InventoryOption {
  value: string;
  label: string;
  type: PhysicalType;
  precio?: number;
}

interface Props {
  items: InventoryItem[];
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const PHYSICAL_TYPES: LineItemType[] = ["lamina", "tornillo", "duretane", "canoa", "bajante", "cumbrera", "cono", "otro_material"];
const isPhysical = (t: LineItemType): t is PhysicalType => PHYSICAL_TYPES.includes(t);

function repriceItems(items: LineItem[], moneda: Moneda, rate: number): LineItem[] {
  return items.map(i => (i.precio_crc === undefined ? i : { ...i, precio_unitario: priceFromCrc(i.precio_crc, moneda, rate) }));
}

function priceFromCrc(precioCrc: number, moneda: Moneda, rate: number): number {
  return moneda === "USD" ? crcToUsd(precioCrc, rate) : precioCrc;
}

let keyCounter = 0;
function newLineItem(): LineItem {
  return { key: keyCounter++, item_type: "lamina", item_id: "", descripcion: "", cantidad: 1, precio_unitario: 0 };
}

// ── Customer picker ───────────────────────────────────────────────────────────

function ClientePicker({
  onSelect,
}: {
  onSelect: (c: { nombre: string; telefono: string; id: string }) => void;
}) {
  const t = useTranslations("ventas");
  const tc = useTranslations("common");
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Cliente[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function handleChange(value: string) {
    setQ(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    if (!value.trim()) { setResults([]); setOpen(false); return; }
    timerRef.current = setTimeout(async () => {
      setLoading(true);
      const res = await fetch(`/api/clientes?q=${encodeURIComponent(value)}`);
      setLoading(false);
      if (res.ok) {
        const data: Cliente[] = await res.json();
        setResults(data);
        setOpen(true);
      }
    }, 300);
  }

  function select(c: Cliente) {
    onSelect({ nombre: c.nombre, telefono: c.telefono ?? "", id: c.id });
    setQ(c.nombre);
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          className="input pl-7 pr-8"
          placeholder={t("buscarClienteReg")}
          value={q}
          onChange={e => handleChange(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
        />
        {q && (
          <span className="absolute right-2 top-1/2 -translate-y-1/2">
            <IconButton
              label={tc("limpiarBusqueda")}
              side="bottom"
              onClick={() => { setQ(""); setResults([]); setOpen(false); onSelect({ nombre: "", telefono: "", id: "" }); }}
              className="text-gray-400 hover:text-gray-600"
            >
              <X size={14} />
            </IconButton>
          </span>
        )}
      </div>
      {open && (
        <div className="absolute z-50 w-full mt-1 bg-surface border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
          {loading && <div className="px-3 py-2 text-xs text-gray-400">{t("buscando")}</div>}
          {!loading && results.length === 0 && (
            <div className="px-3 py-2 text-xs text-gray-400">{tc("sinResultados")}</div>
          )}
          {results.map(c => (
            <button
              key={c.id}
              type="button"
              className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 flex items-center justify-between"
              onClick={() => select(c)}
            >
              <span className="font-medium text-gray-800">{c.nombre}</span>
              <span className="text-xs text-gray-400">{c.telefono ?? c.pais}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function NuevaVentaForm({ items: inventoryItems }: Props) {
  const router = useRouter();
  const t = useTranslations("ventas");
  const tc = useTranslations("common");
  const ti = useTranslations("inventario");
  const te = useTranslations("errors");
  const { saving, run } = useSavingAction();
  const [navigating, setNavigating] = useState(false);
  const [clienteId, setClienteId] = useState("");
  const [cliente, setCliente] = useState("");
  const [tel, setTel] = useState("");
  const [moneda, setMoneda] = useState<Moneda>("CRC");
  const [pais, setPais] = useState<Pais>("CR");
  const [notas, setNotas] = useState("");
  const [tipo, setTipo] = useState<VentaTipo>("factura");
  const [items, setItems] = useState<LineItem[]>([newLineItem()]);
  const esProforma = tipo === "proforma";
  const [tipoCambio, setTipoCambio] = useState("");
  const [rateSource, setRateSource] = useState<string | null>(null);
  const rate = parseFloat(tipoCambio) || 0;

  useEffect(() => {
    if (moneda !== "USD" || tipoCambio) return;
    let cancelled = false;
    fetch("/api/exchange-rate")
      .then(r => r.json())
      .then((d: { rate: number | null; source: string | null }) => {
        if (cancelled || !d.rate) return;
        setTipoCambio(String(d.rate));
        setRateSource(d.source);
        setItems(prev => repriceItems(prev, "USD", d.rate as number));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [moneda, tipoCambio]);

  // Inventory prices are stored in colones; keep inventory-sourced lines in sync when currency or rate change.
  function changeMoneda(next: Moneda) {
    setMoneda(next);
    setItems(prev => repriceItems(prev, next, rate));
  }

  function changeTipoCambio(value: string) {
    setTipoCambio(value);
    setRateSource(null);
    setItems(prev => repriceItems(prev, moneda, parseFloat(value) || 0));
  }

  const typeLabels = useMemo<Record<LineItemType, string>>(() => ({
    lamina: t("itemTypes.lamina"),
    tornillo: t("itemTypes.tornillo"),
    duretane: t("itemTypes.duretane"),
    canoa: t("itemTypes.canoa"),
    bajante: t("itemTypes.bajante"),
    cumbrera: t("itemTypes.cumbrera"),
    cono: t("itemTypes.cono"),
    otro_material: t("itemTypes.otro_material"),
    soldadura: t("itemTypes.soldadura"),
    remodelacion: t("itemTypes.remodelacion"),
    servicio: t("itemTypes.servicio"),
  }), [t]);

  const disp = ti("disponible");
  const inventoryOptions = useMemo<InventoryOption[]>(() => {
    return inventoryItems
      .filter(i => i.categoria !== "herramienta")
      .map(i => ({
        value: i.id,
        label: `${(typeLabels as Record<string, string>)[i.categoria] ?? i.categoria} ${i.nombre} — ${i.cantidad} ${disp}`,
        type: i.categoria as PhysicalType,
        precio: i.precio ?? 0,
      }));
  }, [inventoryItems, disp, typeLabels]);

  function addItem() { setItems(prev => [...prev, newLineItem()]); }
  function removeItem(key: number) { setItems(prev => prev.filter(i => i.key !== key)); }

  function updateItem(key: number, patch: Partial<LineItem>) {
    setItems(prev => prev.map(item => {
      if (item.key !== key) return item;
      const updated = { ...item, ...patch };

      if ("item_id" in patch && patch.item_id) {
        const found = inventoryOptions.find(o => o.value === patch.item_id);
        if (found) {
          updated.descripcion = found.label.split(" — ")[0];
          updated.precio_crc = found.precio ?? 0;
          updated.precio_unitario = priceFromCrc(updated.precio_crc, moneda, rate);
        }
      }

      if ("precio_unitario" in patch || ("item_id" in patch && !patch.item_id)) {
        updated.precio_crc = undefined;
      }

      if (updated.item_type === "soldadura") {
        updated.precio_unitario =
          (updated.sol_materiales ?? 0) +
          (updated.sol_mano_obra ?? 0) +
          (updated.sol_pintura ?? 0) +
          (updated.sol_otros ?? 0);
      }

      return updated;
    }));
  }

  const subtotal = items.reduce((s, i) => s + i.cantidad * i.precio_unitario, 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    for (const i of items) {
      if (isPhysical(i.item_type) && !i.item_id) {
        toast.error(t("articuloRequerido", { tipo: typeLabels[i.item_type] }));
        return;
      }
      if (i.item_type !== "soldadura" && i.cantidad <= 0) {
        toast.error(t("cantidadMayorCero"));
        return;
      }
    }

    if (moneda === "USD" && items.some(i => i.precio_crc !== undefined) && !(rate > 0)) {
      toast.error(t("tipoCambioRequerido"));
      return;
    }

    const body = {
      cliente_id: clienteId || undefined,
      cliente_nombre: cliente || undefined,
      cliente_tel: tel || undefined,
      subtotal,
      total: subtotal,
      moneda,
      pais,
      notas: notas || undefined,
      tipo,
      items: items.map((i): CreateVentaItemInput => ({
        item_type: i.item_type as CreateVentaItemInput["item_type"],
        item_id: isPhysical(i.item_type) ? i.item_id : undefined,
        descripcion: i.descripcion || typeLabels[i.item_type],
        cantidad: i.item_type === "soldadura" ? 1 : i.cantidad,
        precio_unitario: i.precio_unitario,
      })),
    };

    try {
      const res = await run(() =>
        fetch("/api/sales", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
      );

      if (res.ok) {
        toast.success(t(esProforma ? "proformaGuardada" : "ventaRegistrada"));
        setNavigating(true);
        router.push("/ventas");
        router.refresh();
      } else {
        const j = await res.json();
        toast.error(translateApiError(te, j, t(esProforma ? "errorGuardarProforma" : "errorGuardarVenta")));
      }
    } catch {
      toast.error(t(esProforma ? "errorGuardarProforma" : "errorGuardarVenta"));
    }
  }

  const soldaduraBreakdown = [
    { field: "sol_materiales", label: t("soldaduraMateriales") },
    { field: "sol_mano_obra",  label: t("soldaduraManoObra") },
    { field: "sol_pintura",    label: t("soldaduraPintura") },
    { field: "sol_otros",      label: t("soldaduraOtros") },
  ] as const;

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">

      {/* ── Datos del cliente ── */}
      <div className="card p-4 space-y-4">
        <h2 className="font-medium text-gray-700 text-sm">{t("datosCliente")}</h2>

        <div>
          <label className="label">{t("buscarClienteReg")}</label>
          <ClientePicker
            onSelect={({ nombre, telefono, id }) => {
              setClienteId(id);
              if (nombre) setCliente(nombre);
              if (telefono) setTel(telefono);
            }}
          />
          <p className="text-xs text-gray-400 mt-1">{t("completarManual")}</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">{tc("nombre")}</label>
            <input className="input" value={cliente} onChange={e => { setCliente(e.target.value); setClienteId(""); }} placeholder="Pedro Ramírez" />
          </div>
          <div>
            <label className="label">{tc("telefono")}</label>
            <input className="input" value={tel} onChange={e => setTel(e.target.value)} placeholder="8888-0000" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">{tc("pais")}</label>
            <select className="input" value={pais} onChange={e => setPais(e.target.value as Pais)}>
              <option value="CR">Costa Rica (₡)</option>
              <option value="PA">Panamá ($)</option>
            </select>
          </div>
          <div>
            <label className="label">{tc("moneda")}</label>
            <select className="input" value={moneda} onChange={e => changeMoneda(e.target.value as Moneda)}>
              <option value="CRC">Colones (₡ CRC)</option>
              <option value="USD">Dólares ($ USD)</option>
            </select>
          </div>
          {moneda === "USD" && (
            <div className="col-span-2">
              <label className="label">{t("tipoCambio")}</label>
              <input
                type="number" min="0" step="0.01" className="input"
                value={tipoCambio}
                onChange={e => changeTipoCambio(e.target.value)}
                placeholder="510.00"
              />
              <p className="text-xs text-gray-400 mt-1">
                {rateSource ? t("tipoCambioBccr") : t("tipoCambioAyuda")}
              </p>
            </div>
          )}
          <div>
            <label className="label">{t("tipo")}</label>
            <select className="input" value={tipo} onChange={e => setTipo(e.target.value as VentaTipo)}>
              <option value="factura">{t("factura")}</option>
              <option value="proforma">{t("proforma")}</option>
            </select>
          </div>
        </div>
      </div>

      {/* ── Artículos ── */}
      <div className="card p-4 space-y-4">
        <h2 className="font-medium text-gray-700 text-sm">{t("articulosServicios")}</h2>

        {items.map((item, idx) => (
          <div key={item.key} className="space-y-3 pb-4 border-b border-gray-100 last:border-0">
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-400 font-medium">{t("lineaN", { n: idx + 1 })}</span>
              {items.length > 1 && (
                <IconButton label={t("quitarLinea")} onClick={() => removeItem(item.key)} className="text-red-400 hover:text-red-600 p-1">
                  <Trash2 size={14} />
                </IconButton>
              )}
            </div>

            {/* Type selector */}
            <div>
              <label className="label">{t("tipo")}</label>
              <select
                className="input"
                value={item.item_type}
                onChange={e => updateItem(item.key, { item_type: e.target.value as LineItemType, item_id: "", descripcion: "", precio_unitario: 0 })}
              >
                <optgroup label={t("grupoMateriales")}>
                  {(["lamina","canoa","bajante","cumbrera","cono","tornillo","duretane","otro_material"] as LineItemType[]).map(type => (
                    <option key={type} value={type}>{typeLabels[type]}</option>
                  ))}
                </optgroup>
                <optgroup label={t("grupoServicios")}>
                  {(["soldadura","remodelacion","servicio"] as LineItemType[]).map(type => (
                    <option key={type} value={type}>{typeLabels[type]}</option>
                  ))}
                </optgroup>
              </select>
            </div>

            {/* Physical item selector */}
            {isPhysical(item.item_type) && (
              <div>
                <label className="label">{t("artículos")}</label>
                <select
                  className="input"
                  value={item.item_id}
                  onChange={e => updateItem(item.key, { item_id: e.target.value })}
                >
                  <option value="">{t("seleccionarArticulo")}</option>
                  {inventoryOptions
                    .filter(o => o.type === item.item_type)
                    .map(o => <option key={o.value} value={o.value}>{o.label}</option>)
                  }
                </select>
              </div>
            )}

            {/* Service description */}
            {!isPhysical(item.item_type) && (
              <div>
                <label className="label">{tc("descripcion")}</label>
                <input
                  className="input"
                  value={item.descripcion}
                  onChange={e => updateItem(item.key, { descripcion: e.target.value })}
                />
              </div>
            )}

            {/* Soldadura breakdown */}
            {item.item_type === "soldadura" && (
              <div className="bg-blue-50 rounded-lg p-3 space-y-2">
                <p className="text-xs font-medium text-blue-700 mb-2">{t("desgloseCostos")}</p>
                <div className="grid grid-cols-2 gap-2">
                  {soldaduraBreakdown.map(({ field, label }) => (
                    <div key={field}>
                      <label className="label text-xs">{label}</label>
                      <input
                        type="number" min="0" step="0.01" className="input text-sm"
                        value={(item as unknown as Record<string, number>)[field] ?? 0}
                        onChange={e => updateItem(item.key, { [field]: parseFloat(e.target.value) || 0 })}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-blue-200 text-sm">
                  <span className="text-blue-700 font-medium">{t("totalSoldadura")}</span>
                  <span className="font-bold text-blue-900">{formatCurrency(item.precio_unitario, moneda)}</span>
                </div>
              </div>
            )}

            {/* Quantity + price for non-soldadura */}
            {item.item_type !== "soldadura" && (
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="label">{tc("cantidad")}</label>
                  <input
                    type="number" min="0.01" step="0.01" className="input"
                    value={item.cantidad}
                    onChange={e => updateItem(item.key, { cantidad: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <label className="label">{t("precioUnit")}</label>
                  <input
                    type="number" min="0" step="0.01" className="input"
                    value={item.precio_unitario}
                    onChange={e => updateItem(item.key, { precio_unitario: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <label className="label">{tc("subtotal")}</label>
                  <div className="input bg-gray-50 text-gray-600 text-sm flex items-center">
                    {formatCurrency(item.cantidad * item.precio_unitario, moneda)}
                  </div>
                </div>
              </div>
            )}

            {/* Subtotal for soldadura */}
            {item.item_type === "soldadura" && (
              <div className={cn("text-sm flex justify-between px-1", item.precio_unitario > 0 ? "text-gray-700" : "text-gray-400")}>
                <span>{tc("subtotal")}</span>
                <span className="font-medium">{formatCurrency(item.precio_unitario, moneda)}</span>
              </div>
            )}
          </div>
        ))}

        <button type="button" onClick={addItem} className="btn-secondary w-full flex items-center justify-center gap-2 text-sm">
          <Plus size={15} /> {t("agregarLinea")}
        </button>
      </div>

      {/* ── Notas + total ── */}
      <div className="card p-4 space-y-4">
        <div>
          <label className="label">{tc("notas")}</label>
          <textarea className="input h-16 resize-none" value={notas} onChange={e => setNotas(e.target.value)} />
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-gray-100">
          <span className="text-sm text-gray-600">{tc("total")}</span>
          <span className="text-xl font-bold text-gray-900">{formatCurrency(subtotal, moneda)}</span>
        </div>
      </div>

      <div className="flex gap-3">
        <button type="button" onClick={() => router.back()} className="btn-secondary flex-1" disabled={saving || navigating}>{tc("cancelar")}</button>
        <button type="submit" className="btn-primary flex-1 inline-flex items-center justify-center gap-2" disabled={saving || navigating}>
          {(saving || navigating) && <Loader2 size={16} className="animate-spin" />}
          {saving || navigating ? tc("guardando") : t(esProforma ? "guardarProforma" : "registrarVenta")}
        </button>
      </div>
    </form>
  );
}
