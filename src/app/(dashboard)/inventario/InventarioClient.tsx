"use client";

import { useState, useCallback, useMemo } from "react";
import { Plus, Pencil, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import useSWR from "swr";
import { cn, estadoColor } from "@/lib/utils";
import { LowStockBadge } from "@/components/inventory/LowStockBadge";
import { DeleteButton } from "@/components/inventory/DeleteButton";
import { ItemFormModal } from "@/components/inventory/ItemFormModal";
import type { InventoryItem, InventoryItemType } from "@/modules/inventory";
import { IconButton } from "@/components/ui/IconButton";

interface InventarioData {
  items: InventoryItem[];
}

const TAB_KEYS: InventoryItemType[] = [
  "lamina", "canoa", "bajante", "cumbrera", "cono",
  "tornillo", "duretane", "herramienta", "otro_material",
];

const fetcher = (url: string) => fetch(url).then(r => r.json());

// Flatten an InventoryItem back to the flat shape that ItemFormModal expects
function flattenForForm(item: InventoryItem): Record<string, unknown> {
  const base = { id: item.id, cantidad: item.cantidad, notas: item.notas, ...item.atributos };
  switch (item.categoria) {
    case "lamina":
    case "tornillo":
    case "duretane":
      return { ...base, precio_unitario: item.precio };
    case "herramienta":
      return { ...base, nombre: item.nombre };
    case "otro_material":
      return { ...base, descripcion: item.nombre, precio_por_metro: item.precio };
    default:
      return { ...base, precio_por_metro: item.precio };
  }
}

export function InventarioClient() {
  const tInv = useTranslations("inventario");
  const tc = useTranslations("common");
  const [tab, setTab] = useState<InventoryItemType>("lamina");
  const [modal, setModal] = useState<{ open: boolean; data?: Record<string, unknown> }>({ open: false });
  const [q, setQ] = useState("");

  const { data, mutate, isLoading } = useSWR<InventarioData>("/api/inventario", fetcher, {
    dedupingInterval: 30 * 1000,
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
  });

  const tabLabels: Record<InventoryItemType, string> = {
    lamina: tInv("laminas"), canoa: tInv("canoas"), bajante: tInv("bajantes"),
    cumbrera: tInv("cumbreras"), cono: tInv("conos"), tornillo: tInv("tornillos"),
    duretane: tInv("duretanes"), herramienta: tInv("herramientas"), otro_material: tInv("otros"),
  };

  const refresh = useCallback(() => { void mutate(); setModal({ open: false }); }, [mutate]);
  const openEdit = (item: InventoryItem) => setModal({ open: true, data: flattenForForm(item) });
  const openAdd = () => setModal({ open: true });

  const allItems = useMemo(() => data?.items ?? [], [data]);

  const byTab = useMemo(() => {
    const forTab = allItems.filter(i => i.categoria === tab);
    if (!q.trim()) return forTab;
    const lower = q.toLowerCase();
    return forTab.filter(i =>
      i.nombre.toLowerCase().includes(lower) ||
      JSON.stringify(i.atributos).toLowerCase().includes(lower)
    );
  }, [allItems, tab, q]);

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="card p-3 h-12 bg-gray-100" />
        <div className="card p-3 h-10 bg-gray-100" />
        <div className="card p-4 h-48 bg-gray-100" />
      </div>
    );
  }

  return (
    <div>
      {/* Search bar */}
      <div className="card p-3 mb-4 flex gap-2 items-center">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            className="input text-sm h-9 pl-7 pr-8 w-full"
            placeholder={tInv("buscarInventario")}
            value={q}
            onChange={e => setQ(e.target.value)}
          />
          {q && (
            <span className="absolute right-2 top-1/2 -translate-y-1/2">
              <IconButton label={tc("limpiarBusqueda")} side="bottom" onClick={() => setQ("")} className="text-gray-400 hover:text-gray-600">
                <X size={14} />
              </IconButton>
            </span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="overflow-x-auto pb-1 mb-6">
        <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-max min-w-full md:w-fit">
          {TAB_KEYS.map(key => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={cn(
                "px-3 py-1.5 rounded-md text-sm font-medium whitespace-nowrap transition-colors",
                tab === key ? "bg-surface text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
              )}
            >
              {tabLabels[key]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-end mb-4">
        <button onClick={openAdd} className="btn-primary flex items-center gap-2 text-sm">
          <Plus size={16} /> {tInv("agregarTipo", { tipo: tabLabels[tab] })}
        </button>
      </div>

      <InventoryTable
        tab={tab}
        items={byTab}
        tInv={tInv}
        onEdit={openEdit}
        onDeleted={refresh}
      />

      {modal.open && (
        <ItemFormModal
          type={tab}
          typeLabel={tabLabels[tab]}
          initialData={modal.data}
          onClose={() => setModal({ open: false })}
          onSaved={refresh}
        />
      )}
    </div>
  );
}

// ── Shared helpers ────────────────────────────────────────────────────────────

function TableWrapper({ children }: { children?: React.ReactNode }) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto"><table className="w-full text-sm">{children}</table></div>
    </div>
  );
}

function Th({ children }: { children?: React.ReactNode }) {
  return <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide bg-gray-50 border-b border-gray-200">{children}</th>;
}

function Td({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <td className={cn("px-4 py-3 border-b border-gray-100", className)}>{children}</td>;
}

function EmptyState({ label }: { label: string }) {
  const tInv = useTranslations("inventario");
  return <div className="card p-12 text-center text-gray-400 text-sm">{tInv("sinItems", { tipo: label })}</div>;
}

const TOOL_STATE_KEYS: Record<string, "estadoBueno" | "estadoRegular" | "estadoDaniado"> = {
  bueno: "estadoBueno", regular: "estadoRegular", "dañado": "estadoDaniado",
};

function RowActions({ item, onEdit, onDeleted }: {
  item: InventoryItem;
  onEdit: (i: InventoryItem) => void;
  onDeleted: () => void;
}) {
  const tc = useTranslations("common");
  return (
    <div className="flex items-center gap-1">
      <IconButton label={tc("editar")} onClick={() => onEdit(item)} className="p-1.5 text-gray-400 hover:text-primary-600 rounded">
        <Pencil size={15} />
      </IconButton>
      <DeleteButton type={item.categoria} id={item.id} name={item.nombre} onDeleted={onDeleted} />
    </div>
  );
}

// ── Single generic table dispatched by tab ────────────────────────────────────

function InventoryTable({
  tab, items, tInv, onEdit, onDeleted,
}: {
  tab: InventoryItemType;
  items: InventoryItem[];
  tInv: ReturnType<typeof useTranslations>;
  onEdit: (i: InventoryItem) => void;
  onDeleted: () => void;
}) {
  const a = (item: InventoryItem, key: string) => item.atributos[key];

  if (!items.length) return <EmptyState label={tInv(tab === "otro_material" ? "otros" : (tab + "s") as Parameters<typeof tInv>[0])} />;

  if (tab === "lamina") return (
    <TableWrapper>
      <thead><tr><Th>{tInv("calibre")}</Th><Th>{tInv("ancho")}</Th><Th>{tInv("largo")}</Th><Th>{tInv("cantidad")}</Th><Th>{tInv("precio")}</Th><Th /></tr></thead>
      <tbody>{items.map(i => (
        <tr key={i.id} className="hover:bg-gray-50">
          <Td className="font-medium">{String(a(i, "tipo_calibre"))}</Td>
          <Td>{String(a(i, "ancho"))} cm</Td>
          <Td>{String(a(i, "largo"))} m</Td>
          <Td><div className="flex items-center gap-2">{i.cantidad}<LowStockBadge cantidad={i.cantidad} threshold={10} /></div></Td>
          <Td>{i.precio ? `₡ ${Number(i.precio).toLocaleString()}` : "—"}</Td>
          <Td><RowActions item={i} onEdit={onEdit} onDeleted={onDeleted} /></Td>
        </tr>
      ))}</tbody>
    </TableWrapper>
  );

  if (tab === "tornillo") return (
    <TableWrapper>
      <thead><tr><Th>{tInv("tipo")}</Th><Th>{tInv("longitud")}</Th><Th>{tInv("cantidad")}</Th><Th>{tInv("precio")}</Th><Th /></tr></thead>
      <tbody>{items.map(i => (
        <tr key={i.id} className="hover:bg-gray-50">
          <Td className="capitalize font-medium">{String(a(i, "tipo"))}</Td>
          <Td>{String(a(i, "longitud"))}&quot;</Td>
          <Td><div className="flex items-center gap-2">{i.cantidad}<LowStockBadge cantidad={i.cantidad} threshold={50} /></div></Td>
          <Td>{i.precio ? `₡ ${Number(i.precio).toLocaleString()}` : "—"}</Td>
          <Td><RowActions item={i} onEdit={onEdit} onDeleted={onDeleted} /></Td>
        </tr>
      ))}</tbody>
    </TableWrapper>
  );

  if (tab === "duretane") return (
    <TableWrapper>
      <thead><tr><Th>{tInv("tipo")}</Th><Th>{tInv("cantidad")}</Th><Th>{tInv("precio")}</Th><Th /></tr></thead>
      <tbody>{items.map(i => (
        <tr key={i.id} className="hover:bg-gray-50">
          <Td className="font-medium">{String(a(i, "tipo"))}</Td>
          <Td><div className="flex items-center gap-2">{i.cantidad}<LowStockBadge cantidad={i.cantidad} threshold={2} /></div></Td>
          <Td>{i.precio ? `₡ ${Number(i.precio).toLocaleString()}` : "—"}</Td>
          <Td><RowActions item={i} onEdit={onEdit} onDeleted={onDeleted} /></Td>
        </tr>
      ))}</tbody>
    </TableWrapper>
  );

  if (tab === "herramienta") return (
    <TableWrapper>
      <thead><tr><Th>{tInv("nombre")}</Th><Th>{tInv("estado")}</Th><Th>{tInv("cantidad")}</Th><Th /></tr></thead>
      <tbody>{items.map(i => (
        <tr key={i.id} className="hover:bg-gray-50">
          <Td className="font-medium">{i.nombre}</Td>
          <Td><span className={estadoColor(String(a(i, "estado"))) + " inline-flex capitalize"}>{TOOL_STATE_KEYS[String(a(i, "estado"))] ? tInv(TOOL_STATE_KEYS[String(a(i, "estado"))]) : String(a(i, "estado"))}</span></Td>
          <Td>{i.cantidad}</Td>
          <Td><RowActions item={i} onEdit={onEdit} onDeleted={onDeleted} /></Td>
        </tr>
      ))}</tbody>
    </TableWrapper>
  );

  if (tab === "cono") return (
    <TableWrapper>
      <thead><tr><Th>{tInv("longitud")}</Th><Th>{tInv("cantidad")}</Th><Th>{tInv("precioPorMetro")}</Th><Th /></tr></thead>
      <tbody>{items.map(i => (
        <tr key={i.id} className="hover:bg-gray-50">
          <Td className="font-medium">{String(a(i, "longitud"))} m</Td>
          <Td><div className="flex items-center gap-2">{i.cantidad}<LowStockBadge cantidad={i.cantidad} threshold={5} /></div></Td>
          <Td>{i.precio ? `₡ ${Number(i.precio).toLocaleString()}` : "—"}</Td>
          <Td><RowActions item={i} onEdit={onEdit} onDeleted={onDeleted} /></Td>
        </tr>
      ))}</tbody>
    </TableWrapper>
  );

  if (tab === "otro_material") return (
    <TableWrapper>
      <thead><tr><Th>{tInv("descripcionLabel")}</Th><Th>{tInv("calibre")}</Th><Th>{tInv("tamano")}</Th><Th>{tInv("longitud")}</Th><Th>{tInv("cantidad")}</Th><Th>{tInv("precioPorMetro")}</Th><Th /></tr></thead>
      <tbody>{items.map(i => (
        <tr key={i.id} className="hover:bg-gray-50">
          <Td className="font-medium">{i.nombre}</Td>
          <Td>{i.atributos.calibre ? String(i.atributos.calibre) : "—"}</Td>
          <Td>{i.atributos.tamano_pulgadas ? `${i.atributos.tamano_pulgadas}"` : "—"}</Td>
          <Td>{i.atributos.longitud ? `${i.atributos.longitud} m` : "—"}</Td>
          <Td><div className="flex items-center gap-2">{i.cantidad}<LowStockBadge cantidad={i.cantidad} threshold={3} /></div></Td>
          <Td>{i.precio ? `₡ ${Number(i.precio).toLocaleString()}` : "—"}</Td>
          <Td><RowActions item={i} onEdit={onEdit} onDeleted={onDeleted} /></Td>
        </tr>
      ))}</tbody>
    </TableWrapper>
  );

  // canoa, bajante, cumbrera — all share the same por-metro columns
  const threshold = 5;
  const showTipo = tab === "bajante";
  return (
    <TableWrapper>
      <thead>
        <tr>
          {showTipo && <Th>{tInv("tipo")}</Th>}
          <Th>{tInv("calibre")}</Th><Th>{tInv("tamano")}</Th><Th>{tInv("longitud")}</Th>
          <Th>{tInv("cantidadMetros")}</Th><Th>{tInv("precioPorMetro")}</Th><Th />
        </tr>
      </thead>
      <tbody>{items.map(i => (
        <tr key={i.id} className="hover:bg-gray-50">
          {showTipo && <Td><span className="badge-success capitalize">{String(a(i, "tipo"))}</span></Td>}
          <Td className="font-medium">{String(a(i, "calibre"))}</Td>
          <Td>{String(a(i, "tamano_pulgadas"))}&quot;</Td>
          <Td>{String(a(i, "longitud"))} m</Td>
          <Td><div className="flex items-center gap-2">{i.cantidad}<LowStockBadge cantidad={i.cantidad} threshold={threshold} /></div></Td>
          <Td>{i.precio ? `₡ ${Number(i.precio).toLocaleString()}` : "—"}</Td>
          <Td><RowActions item={i} onEdit={onEdit} onDeleted={onDeleted} /></Td>
        </tr>
      ))}</tbody>
    </TableWrapper>
  );
}
