"use client";

import { useState, useCallback, useMemo } from "react";
import { Plus, Pencil, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn, estadoColor } from "@/lib/utils";
import { LowStockBadge } from "@/components/inventory/LowStockBadge";
import { DeleteButton } from "@/components/inventory/DeleteButton";
import { ItemFormModal } from "@/components/inventory/ItemFormModal";
import type {
  Lamina, Tornillo, Duretane, Herramienta,
  Canoa, Bajante, Cumbrera, Cono, OtroMaterial,
  InventoryItemType,
} from "@/modules/inventory";
import { useRouter } from "next/navigation";

const TAB_KEYS: InventoryItemType[] = [
  "lamina", "canoa", "bajante", "cumbrera", "cono",
  "tornillo", "duretane", "herramienta", "otro_material",
];

interface Props {
  initialLaminas: Lamina[];
  initialTornillos: Tornillo[];
  initialDuretanes: Duretane[];
  initialHerramientas: Herramienta[];
  initialCanoas: Canoa[];
  initialBajantes: Bajante[];
  initialCumbreras: Cumbrera[];
  initialConos: Cono[];
  initialOtros: OtroMaterial[];
}

export function InventarioClient({
  initialLaminas, initialTornillos, initialDuretanes, initialHerramientas,
  initialCanoas, initialBajantes, initialCumbreras, initialConos, initialOtros,
}: Props) {
  const tInv = useTranslations("inventario");
  const router = useRouter();
  const [tab, setTab] = useState<InventoryItemType>("lamina");
  const [modal, setModal] = useState<{ open: boolean; data?: Record<string, unknown> }>({ open: false });
  const [q, setQ] = useState("");

  const tabLabels: Record<InventoryItemType, string> = {
    lamina: tInv("laminas"), canoa: tInv("canoas"), bajante: tInv("bajantes"),
    cumbrera: tInv("cumbreras"), cono: tInv("conos"), tornillo: tInv("tornillos"),
    duretane: tInv("duretanes"), herramienta: tInv("herramientas"), otro_material: tInv("otros"),
  };

  const refresh = useCallback(() => { router.refresh(); setModal({ open: false }); }, [router]);
  const openEdit = (d: Record<string, unknown>) => setModal({ open: true, data: d });
  const openAdd = () => setModal({ open: true });

  function filterItems<T>(items: T[]): T[] {
    if (!q.trim()) return items;
    const lower = q.toLowerCase();
    return items.filter(item =>
      Object.values(item as object).some(v => String(v ?? "").toLowerCase().includes(lower))
    );
  }

  const filtered = useMemo(() => ({
    laminas:      filterItems(initialLaminas),
    tornillos:    filterItems(initialTornillos),
    duretanes:    filterItems(initialDuretanes),
    herramientas: filterItems(initialHerramientas),
    canoas:       filterItems(initialCanoas),
    bajantes:     filterItems(initialBajantes),
    cumbreras:    filterItems(initialCumbreras),
    conos:        filterItems(initialConos),
    otros:        filterItems(initialOtros),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [q, initialLaminas, initialTornillos, initialDuretanes, initialHerramientas,
       initialCanoas, initialBajantes, initialCumbreras, initialConos, initialOtros]);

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
            <button onClick={() => setQ("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
              <X size={14} />
            </button>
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
                tab === key ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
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

      {tab === "lamina"        && <LaminasTable        data={filtered.laminas}      onEdit={openEdit} onDeleted={refresh} />}
      {tab === "canoa"         && <CanoasTable         data={filtered.canoas}       onEdit={openEdit} onDeleted={refresh} />}
      {tab === "bajante"       && <BajantesTable       data={filtered.bajantes}     onEdit={openEdit} onDeleted={refresh} />}
      {tab === "cumbrera"      && <CumbrerasTable      data={filtered.cumbreras}    onEdit={openEdit} onDeleted={refresh} />}
      {tab === "cono"          && <ConosTable          data={filtered.conos}        onEdit={openEdit} onDeleted={refresh} />}
      {tab === "tornillo"      && <TornillosTable      data={filtered.tornillos}    onEdit={openEdit} onDeleted={refresh} />}
      {tab === "duretane"      && <DuretanesTable      data={filtered.duretanes}    onEdit={openEdit} onDeleted={refresh} />}
      {tab === "herramienta"   && <HerramientasTable   data={filtered.herramientas} onEdit={openEdit} onDeleted={refresh} />}
      {tab === "otro_material" && <OtrosTable          data={filtered.otros}        onEdit={openEdit} onDeleted={refresh} />}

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

function Actions({ type, id, name, onEdit, onDeleted, data }: {
  type: InventoryItemType; id: string; name: string;
  onEdit: (d: Record<string, unknown>) => void;
  onDeleted: () => void;
  data: Record<string, unknown>;
}) {
  return (
    <div className="flex items-center gap-1">
      <button onClick={() => onEdit(data)} className="p-1.5 text-gray-400 hover:text-primary-600 rounded"><Pencil size={15} /></button>
      <DeleteButton type={type} id={id} name={name} onDeleted={onDeleted} />
    </div>
  );
}

// ── Tables ────────────────────────────────────────────────────────────────────

function LaminasTable({ data, onEdit, onDeleted }: { data: Lamina[]; onEdit: (d: Record<string, unknown>) => void; onDeleted: () => void }) {
  const t = useTranslations("inventario");
  if (!data.length) return <EmptyState label={t("laminas")} />;
  return (
    <TableWrapper>
      <thead><tr><Th>{t("calibre")}</Th><Th>{t("ancho")}</Th><Th>{t("largo")}</Th><Th>{t("cantidad")}</Th><Th>{t("precio")}</Th><Th></Th></tr></thead>
      <tbody>{data.map(l => (
        <tr key={l.id} className="hover:bg-gray-50">
          <Td className="font-medium">{l.tipo_calibre}</Td>
          <Td>{l.ancho} cm</Td>
          <Td>{l.largo} m</Td>
          <Td><div className="flex items-center gap-2">{l.cantidad}<LowStockBadge cantidad={l.cantidad} threshold={10} /></div></Td>
          <Td>{l.precio_unitario ? `₡ ${l.precio_unitario.toLocaleString()}` : "—"}</Td>
          <Td><Actions type="lamina" id={l.id} name={l.tipo_calibre} onEdit={onEdit} onDeleted={onDeleted} data={l as unknown as Record<string, unknown>} /></Td>
        </tr>
      ))}</tbody>
    </TableWrapper>
  );
}

function CanoasTable({ data, onEdit, onDeleted }: { data: Canoa[]; onEdit: (d: Record<string, unknown>) => void; onDeleted: () => void }) {
  const t = useTranslations("inventario");
  if (!data.length) return <EmptyState label={t("canoas")} />;
  return (
    <TableWrapper>
      <thead><tr><Th>{t("calibre")}</Th><Th>{t("tamano")}</Th><Th>{t("longitud")}</Th><Th>{t("cantidadMetros")}</Th><Th>{t("precioPorMetro")}</Th><Th></Th></tr></thead>
      <tbody>{data.map(c => (
        <tr key={c.id} className="hover:bg-gray-50">
          <Td className="font-medium">{c.calibre}</Td>
          <Td>{c.tamano_pulgadas}&quot;</Td>
          <Td>{c.longitud} m</Td>
          <Td><div className="flex items-center gap-2">{c.cantidad}<LowStockBadge cantidad={c.cantidad} threshold={5} /></div></Td>
          <Td>{c.precio_por_metro ? `₡ ${c.precio_por_metro.toLocaleString()}` : "—"}</Td>
          <Td><Actions type="canoa" id={c.id} name={`Canoa ${c.calibre} ${c.tamano_pulgadas}"`} onEdit={onEdit} onDeleted={onDeleted} data={c as unknown as Record<string, unknown>} /></Td>
        </tr>
      ))}</tbody>
    </TableWrapper>
  );
}

function BajantesTable({ data, onEdit, onDeleted }: { data: Bajante[]; onEdit: (d: Record<string, unknown>) => void; onDeleted: () => void }) {
  const t = useTranslations("inventario");
  if (!data.length) return <EmptyState label={t("bajantes")} />;
  return (
    <TableWrapper>
      <thead><tr><Th>{t("tipo")}</Th><Th>{t("calibre")}</Th><Th>{t("tamano")}</Th><Th>{t("longitud")}</Th><Th>{t("cantidadMetros")}</Th><Th>{t("precioPorMetro")}</Th><Th></Th></tr></thead>
      <tbody>{data.map(b => (
        <tr key={b.id} className="hover:bg-gray-50">
          <Td><span className="badge-success capitalize">{b.tipo}</span></Td>
          <Td className="font-medium">{b.calibre}</Td>
          <Td>{b.tamano_pulgadas}&quot;</Td>
          <Td>{b.longitud} m</Td>
          <Td><div className="flex items-center gap-2">{b.cantidad}<LowStockBadge cantidad={b.cantidad} threshold={5} /></div></Td>
          <Td>{b.precio_por_metro ? `₡ ${b.precio_por_metro.toLocaleString()}` : "—"}</Td>
          <Td><Actions type="bajante" id={b.id} name={`Bajante ${b.tipo} ${b.tamano_pulgadas}"`} onEdit={onEdit} onDeleted={onDeleted} data={b as unknown as Record<string, unknown>} /></Td>
        </tr>
      ))}</tbody>
    </TableWrapper>
  );
}

function CumbrerasTable({ data, onEdit, onDeleted }: { data: Cumbrera[]; onEdit: (d: Record<string, unknown>) => void; onDeleted: () => void }) {
  const t = useTranslations("inventario");
  if (!data.length) return <EmptyState label={t("cumbreras")} />;
  return (
    <TableWrapper>
      <thead><tr><Th>{t("calibre")}</Th><Th>{t("tamano")}</Th><Th>{t("longitud")}</Th><Th>{t("cantidadMetros")}</Th><Th>{t("precioPorMetro")}</Th><Th></Th></tr></thead>
      <tbody>{data.map(c => (
        <tr key={c.id} className="hover:bg-gray-50">
          <Td className="font-medium">{c.calibre}</Td>
          <Td>{c.tamano_pulgadas}&quot;</Td>
          <Td>{c.longitud} m</Td>
          <Td><div className="flex items-center gap-2">{c.cantidad}<LowStockBadge cantidad={c.cantidad} threshold={5} /></div></Td>
          <Td>{c.precio_por_metro ? `₡ ${c.precio_por_metro.toLocaleString()}` : "—"}</Td>
          <Td><Actions type="cumbrera" id={c.id} name={`Cumbrera ${c.calibre} ${c.tamano_pulgadas}"`} onEdit={onEdit} onDeleted={onDeleted} data={c as unknown as Record<string, unknown>} /></Td>
        </tr>
      ))}</tbody>
    </TableWrapper>
  );
}

function ConosTable({ data, onEdit, onDeleted }: { data: Cono[]; onEdit: (d: Record<string, unknown>) => void; onDeleted: () => void }) {
  const t = useTranslations("inventario");
  if (!data.length) return <EmptyState label={t("conos")} />;
  return (
    <TableWrapper>
      <thead><tr><Th>{t("longitud")}</Th><Th>{t("cantidad")}</Th><Th>{t("precioPorMetro")}</Th><Th></Th></tr></thead>
      <tbody>{data.map(c => (
        <tr key={c.id} className="hover:bg-gray-50">
          <Td className="font-medium">{c.longitud} m</Td>
          <Td><div className="flex items-center gap-2">{c.cantidad}<LowStockBadge cantidad={c.cantidad} threshold={5} /></div></Td>
          <Td>{c.precio_por_metro ? `₡ ${c.precio_por_metro.toLocaleString()}` : "—"}</Td>
          <Td><Actions type="cono" id={c.id} name={`Cono ${c.longitud}m`} onEdit={onEdit} onDeleted={onDeleted} data={c as unknown as Record<string, unknown>} /></Td>
        </tr>
      ))}</tbody>
    </TableWrapper>
  );
}

function TornillosTable({ data, onEdit, onDeleted }: { data: Tornillo[]; onEdit: (d: Record<string, unknown>) => void; onDeleted: () => void }) {
  const t = useTranslations("inventario");
  if (!data.length) return <EmptyState label={t("tornillos")} />;
  return (
    <TableWrapper>
      <thead><tr><Th>{t("tipo")}</Th><Th>{t("longitud")}</Th><Th>{t("cantidad")}</Th><Th>{t("precio")}</Th><Th></Th></tr></thead>
      <tbody>{data.map(tornillo => (
        <tr key={tornillo.id} className="hover:bg-gray-50">
          <Td className="capitalize font-medium">{tornillo.tipo}</Td>
          <Td>{tornillo.longitud}&quot;</Td>
          <Td><div className="flex items-center gap-2">{tornillo.cantidad}<LowStockBadge cantidad={tornillo.cantidad} threshold={50} /></div></Td>
          <Td>{tornillo.precio_unitario ? `₡ ${tornillo.precio_unitario.toLocaleString()}` : "—"}</Td>
          <Td><Actions type="tornillo" id={tornillo.id} name={`Tornillo ${tornillo.tipo}`} onEdit={onEdit} onDeleted={onDeleted} data={tornillo as unknown as Record<string, unknown>} /></Td>
        </tr>
      ))}</tbody>
    </TableWrapper>
  );
}

function DuretanesTable({ data, onEdit, onDeleted }: { data: Duretane[]; onEdit: (d: Record<string, unknown>) => void; onDeleted: () => void }) {
  const t = useTranslations("inventario");
  if (!data.length) return <EmptyState label={t("duretanes")} />;
  return (
    <TableWrapper>
      <thead><tr><Th>{t("tipo")}</Th><Th>{t("cantidad")}</Th><Th>{t("precio")}</Th><Th></Th></tr></thead>
      <tbody>{data.map(d => (
        <tr key={d.id} className="hover:bg-gray-50">
          <Td className="font-medium">{d.tipo}</Td>
          <Td><div className="flex items-center gap-2">{d.cantidad}<LowStockBadge cantidad={d.cantidad} threshold={2} /></div></Td>
          <Td>{d.precio_unitario ? `₡ ${d.precio_unitario.toLocaleString()}` : "—"}</Td>
          <Td><Actions type="duretane" id={d.id} name={d.tipo} onEdit={onEdit} onDeleted={onDeleted} data={d as unknown as Record<string, unknown>} /></Td>
        </tr>
      ))}</tbody>
    </TableWrapper>
  );
}

function HerramientasTable({ data, onEdit, onDeleted }: { data: Herramienta[]; onEdit: (d: Record<string, unknown>) => void; onDeleted: () => void }) {
  const t = useTranslations("inventario");
  if (!data.length) return <EmptyState label={t("herramientas")} />;
  return (
    <TableWrapper>
      <thead><tr><Th>{t("nombre")}</Th><Th>{t("estado")}</Th><Th>{t("cantidad")}</Th><Th></Th></tr></thead>
      <tbody>{data.map(h => (
        <tr key={h.id} className="hover:bg-gray-50">
          <Td className="font-medium">{h.nombre}</Td>
          <Td><span className={estadoColor(h.estado) + " inline-flex capitalize"}>{h.estado}</span></Td>
          <Td>{h.cantidad}</Td>
          <Td><Actions type="herramienta" id={h.id} name={h.nombre} onEdit={onEdit} onDeleted={onDeleted} data={h as unknown as Record<string, unknown>} /></Td>
        </tr>
      ))}</tbody>
    </TableWrapper>
  );
}

function OtrosTable({ data, onEdit, onDeleted }: { data: OtroMaterial[]; onEdit: (d: Record<string, unknown>) => void; onDeleted: () => void }) {
  const t = useTranslations("inventario");
  if (!data.length) return <EmptyState label={t("otros")} />;
  return (
    <TableWrapper>
      <thead><tr><Th>{t("descripcionLabel")}</Th><Th>{t("calibre")}</Th><Th>{t("tamano")}</Th><Th>{t("longitud")}</Th><Th>{t("cantidad")}</Th><Th>{t("precioPorMetro")}</Th><Th></Th></tr></thead>
      <tbody>{data.map(o => (
        <tr key={o.id} className="hover:bg-gray-50">
          <Td className="font-medium">{o.descripcion}</Td>
          <Td>{o.calibre ?? "—"}</Td>
          <Td>{o.tamano_pulgadas ? `${o.tamano_pulgadas}"` : "—"}</Td>
          <Td>{o.longitud ? `${o.longitud} m` : "—"}</Td>
          <Td><div className="flex items-center gap-2">{o.cantidad}<LowStockBadge cantidad={o.cantidad} threshold={3} /></div></Td>
          <Td>{o.precio_por_metro ? `₡ ${o.precio_por_metro.toLocaleString()}` : "—"}</Td>
          <Td><Actions type="otro_material" id={o.id} name={o.descripcion} onEdit={onEdit} onDeleted={onDeleted} data={o as unknown as Record<string, unknown>} /></Td>
        </tr>
      ))}</tbody>
    </TableWrapper>
  );
}
