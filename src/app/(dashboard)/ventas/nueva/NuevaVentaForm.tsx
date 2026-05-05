"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Search, X } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency, cn } from "@/lib/utils";
import type {
  Lamina, Tornillo, Duretane,
  Canoa, Bajante, Cumbrera, Cono, OtroMaterial,
} from "@/modules/inventory";
import type { CreateVentaItemInput, Moneda, Pais, VentaTipo } from "@/modules/sales";
import type { Cliente } from "@/modules/clientes";

// ── Types ─────────────────────────────────────────────────────────────────────

type PhysicalType = "lamina" | "tornillo" | "duretane" | "canoa" | "bajante" | "cumbrera" | "cono" | "otro_material";
type ServiceType  = "soldadura" | "remodelacion" | "servicio";
type LineItemType = PhysicalType | ServiceType;

interface LineItem {
  key: number;
  item_type: LineItemType;
  item_id: string;
  descripcion: string;
  cantidad: number;
  precio_unitario: number;
  // soldadura breakdown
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
  laminas: Lamina[]; tornillos: Tornillo[]; duretanes: Duretane[];
  canoas: Canoa[]; bajantes: Bajante[]; cumbreras: Cumbrera[];
  conos: Cono[]; otros: OtroMaterial[];
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const PHYSICAL_TYPES: LineItemType[] = ["lamina", "tornillo", "duretane", "canoa", "bajante", "cumbrera", "cono", "otro_material"];
const isPhysical = (t: LineItemType): t is PhysicalType => PHYSICAL_TYPES.includes(t);

const TYPE_LABELS: Record<LineItemType, string> = {
  lamina: "Lámina", tornillo: "Tornillo", duretane: "Duretane",
  canoa: "Canoa", bajante: "Bajante", cumbrera: "Cumbrera",
  cono: "Cono", otro_material: "Otro material",
  soldadura: "Soldadura", remodelacion: "Remodelación", servicio: "Servicio",
};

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
          placeholder="Buscar cliente registrado…"
          value={q}
          onChange={e => handleChange(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
        />
        {q && (
          <button
            type="button"
            onClick={() => { setQ(""); setResults([]); setOpen(false); onSelect({ nombre: "", telefono: "", id: "" }); }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X size={14} />
          </button>
        )}
      </div>
      {open && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
          {loading && <div className="px-3 py-2 text-xs text-gray-400">Buscando…</div>}
          {!loading && results.length === 0 && (
            <div className="px-3 py-2 text-xs text-gray-400">Sin resultados</div>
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

export function NuevaVentaForm({ laminas, tornillos, duretanes, canoas, bajantes, cumbreras, conos, otros }: Props) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [clienteId, setClienteId] = useState("");
  const [cliente, setCliente] = useState("");
  const [tel, setTel] = useState("");
  const [moneda, setMoneda] = useState<Moneda>("CRC");
  const [pais, setPais] = useState<Pais>("CR");
  const [notas, setNotas] = useState("");
  const [tipo, setTipo] = useState<VentaTipo>("factura");
  const [items, setItems] = useState<LineItem[]>([newLineItem()]);

  // Build flat options list for each physical type
  const inventoryOptions: InventoryOption[] = [
    ...laminas.map(l => ({ value: l.id, label: `Lámina ${l.tipo_calibre} ${l.ancho}cm — ${l.cantidad} disp.`, type: "lamina" as const, precio: l.precio_unitario ?? 0 })),
    ...tornillos.map(t => ({ value: t.id, label: `Tornillo ${t.tipo} ${t.longitud}" — ${t.cantidad} disp.`, type: "tornillo" as const, precio: t.precio_unitario ?? 0 })),
    ...duretanes.map(d => ({ value: d.id, label: `Duretane: ${d.tipo} — ${d.cantidad} disp.`, type: "duretane" as const, precio: d.precio_unitario ?? 0 })),
    ...canoas.map(c => ({ value: c.id, label: `Canoa ${c.calibre} ${c.tamano_pulgadas}" — ${c.cantidad}m disp.`, type: "canoa" as const, precio: c.precio_por_metro ?? 0 })),
    ...bajantes.map(b => ({ value: b.id, label: `Bajante ${b.tipo} ${b.tamano_pulgadas}" — ${b.cantidad}m disp.`, type: "bajante" as const, precio: b.precio_por_metro ?? 0 })),
    ...cumbreras.map(c => ({ value: c.id, label: `Cumbrera ${c.calibre} ${c.tamano_pulgadas}" — ${c.cantidad}m disp.`, type: "cumbrera" as const, precio: c.precio_por_metro ?? 0 })),
    ...conos.map(c => ({ value: c.id, label: `Cono ${c.longitud}m — ${c.cantidad} disp.`, type: "cono" as const, precio: c.precio_por_metro ?? 0 })),
    ...otros.map(o => ({ value: o.id, label: `${o.descripcion} — ${o.cantidad} disp.`, type: "otro_material" as const, precio: o.precio_por_metro ?? 0 })),
  ];

  function addItem() { setItems(prev => [...prev, newLineItem()]); }
  function removeItem(key: number) { setItems(prev => prev.filter(i => i.key !== key)); }

  function updateItem(key: number, patch: Partial<LineItem>) {
    setItems(prev => prev.map(item => {
      if (item.key !== key) return item;
      const updated = { ...item, ...patch };

      // Auto-fill when item_id changes
      if ("item_id" in patch && patch.item_id) {
        const found = inventoryOptions.find(o => o.value === patch.item_id);
        if (found) {
          updated.descripcion = found.label.split(" — ")[0];
          updated.precio_unitario = found.precio ?? 0;
        }
      }

      // Recalculate soldadura total from breakdown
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
        toast.error(`Seleccione un artículo en la línea de tipo "${TYPE_LABELS[i.item_type]}".`);
        return;
      }
      if (i.item_type !== "soldadura" && i.cantidad <= 0) {
        toast.error("La cantidad debe ser mayor a 0.");
        return;
      }
    }

    setSaving(true);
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
        descripcion: i.descripcion || TYPE_LABELS[i.item_type],
        cantidad: i.item_type === "soldadura" ? 1 : i.cantidad,
        precio_unitario: i.precio_unitario,
      })),
    };

    const res = await fetch("/api/sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    setSaving(false);
    if (res.ok) {
      toast.success("Venta registrada correctamente");
      router.push("/ventas");
      router.refresh();
    } else {
      const j = await res.json();
      toast.error(j.error ?? "Error al guardar la venta");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">

      {/* ── Datos del cliente ── */}
      <div className="card p-4 space-y-4">
        <h2 className="font-medium text-gray-700 text-sm">Datos del cliente (opcional)</h2>

        {/* Search existing client */}
        <div>
          <label className="label">Buscar cliente registrado</label>
          <ClientePicker
            onSelect={({ nombre, telefono, id }) => {
              setClienteId(id);
              if (nombre) setCliente(nombre);
              if (telefono) setTel(telefono);
            }}
          />
          <p className="text-xs text-gray-400 mt-1">
            O completar manualmente:
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Nombre</label>
            <input className="input" value={cliente} onChange={e => { setCliente(e.target.value); setClienteId(""); }} placeholder="Pedro Ramírez" />
          </div>
          <div>
            <label className="label">Teléfono</label>
            <input className="input" value={tel} onChange={e => setTel(e.target.value)} placeholder="8888-0000" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">País</label>
            <select className="input" value={pais} onChange={e => setPais(e.target.value as Pais)}>
              <option value="CR">Costa Rica (₡)</option>
              <option value="PA">Panamá ($)</option>
            </select>
          </div>
          <div>
            <label className="label">Moneda</label>
            <select className="input" value={moneda} onChange={e => setMoneda(e.target.value as Moneda)}>
              <option value="CRC">Colones (₡ CRC)</option>
              <option value="USD">Dólares ($ USD)</option>
            </select>
          </div>
          <div>
            <label className="label">Tipo de documento</label>
            <select className="input" value={tipo} onChange={e => setTipo(e.target.value as VentaTipo)}>
              <option value="factura">Factura</option>
              <option value="proforma">Proforma</option>
            </select>
          </div>
        </div>
      </div>

      {/* ── Artículos ── */}
      <div className="card p-4 space-y-4">
        <h2 className="font-medium text-gray-700 text-sm">Artículos / Servicios</h2>

        {items.map((item, idx) => (
          <div key={item.key} className="space-y-3 pb-4 border-b border-gray-100 last:border-0">
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-400 font-medium">Línea {idx + 1}</span>
              {items.length > 1 && (
                <button type="button" onClick={() => removeItem(item.key)} className="text-red-400 hover:text-red-600 p-1">
                  <Trash2 size={14} />
                </button>
              )}
            </div>

            {/* Type selector */}
            <div>
              <label className="label">Tipo</label>
              <select
                className="input"
                value={item.item_type}
                onChange={e => updateItem(item.key, { item_type: e.target.value as LineItemType, item_id: "", descripcion: "", precio_unitario: 0 })}
              >
                <optgroup label="Materiales">
                  {(["lamina","canoa","bajante","cumbrera","cono","tornillo","duretane","otro_material"] as LineItemType[]).map(t => (
                    <option key={t} value={t}>{TYPE_LABELS[t]}</option>
                  ))}
                </optgroup>
                <optgroup label="Servicios">
                  <option value="soldadura">Soldadura</option>
                  <option value="remodelacion">Remodelación</option>
                  <option value="servicio">Servicio general</option>
                </optgroup>
              </select>
            </div>

            {/* Physical item selector */}
            {isPhysical(item.item_type) && (
              <div>
                <label className="label">Artículo</label>
                <select
                  className="input"
                  value={item.item_id}
                  onChange={e => updateItem(item.key, { item_id: e.target.value })}
                >
                  <option value="">-- Seleccionar --</option>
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
                <label className="label">Descripción del servicio</label>
                <input
                  className="input"
                  value={item.descripcion}
                  onChange={e => updateItem(item.key, { descripcion: e.target.value })}
                  placeholder={
                    item.item_type === "soldadura" ? "Ej: Soldadura techo bodega norte" :
                    item.item_type === "remodelacion" ? "Ej: Remodelación canoa principal" :
                    "Descripción del servicio"
                  }
                />
              </div>
            )}

            {/* Soldadura breakdown */}
            {item.item_type === "soldadura" && (
              <div className="bg-blue-50 rounded-lg p-3 space-y-2">
                <p className="text-xs font-medium text-blue-700 mb-2">Desglose de costos</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { field: "sol_materiales", label: "Materiales" },
                    { field: "sol_mano_obra",  label: "Mano de obra" },
                    { field: "sol_pintura",    label: "Pintura" },
                    { field: "sol_otros",      label: "Otros" },
                  ].map(({ field, label }) => (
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
                  <span className="text-blue-700 font-medium">Total soldadura</span>
                  <span className="font-bold text-blue-900">{formatCurrency(item.precio_unitario, moneda)}</span>
                </div>
              </div>
            )}

            {/* Quantity + price for non-soldadura */}
            {item.item_type !== "soldadura" && (
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="label">Cantidad</label>
                  <input
                    type="number" min="0.01" step="0.01" className="input"
                    value={item.cantidad}
                    onChange={e => updateItem(item.key, { cantidad: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <label className="label">Precio unit.</label>
                  <input
                    type="number" min="0" step="0.01" className="input"
                    value={item.precio_unitario}
                    onChange={e => updateItem(item.key, { precio_unitario: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <label className="label">Subtotal</label>
                  <div className="input bg-gray-50 text-gray-600 text-sm flex items-center">
                    {formatCurrency(item.cantidad * item.precio_unitario, moneda)}
                  </div>
                </div>
              </div>
            )}

            {/* Subtotal for soldadura (cantidad = 1 implicitly) */}
            {item.item_type === "soldadura" && (
              <div className={cn("text-sm flex justify-between px-1", item.precio_unitario > 0 ? "text-gray-700" : "text-gray-400")}>
                <span>Subtotal</span>
                <span className="font-medium">{formatCurrency(item.precio_unitario, moneda)}</span>
              </div>
            )}
          </div>
        ))}

        <button type="button" onClick={addItem} className="btn-secondary w-full flex items-center justify-center gap-2 text-sm">
          <Plus size={15} /> Agregar línea
        </button>
      </div>

      {/* ── Notas + total ── */}
      <div className="card p-4 space-y-4">
        <div>
          <label className="label">Notas</label>
          <textarea className="input h-16 resize-none" value={notas} onChange={e => setNotas(e.target.value)} placeholder="Observaciones del trabajo..." />
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-gray-100">
          <span className="text-sm text-gray-600">Total</span>
          <span className="text-xl font-bold text-gray-900">{formatCurrency(subtotal, moneda)}</span>
        </div>
      </div>

      <div className="flex gap-3">
        <button type="button" onClick={() => router.back()} className="btn-secondary flex-1">Cancelar</button>
        <button type="submit" className="btn-primary flex-1" disabled={saving}>
          {saving ? "Guardando..." : "Registrar venta"}
        </button>
      </div>
    </form>
  );
}
