// PUBLIC INTERFACE — only import from this file, never from queries/*
export type {
  InventoryItem, InventoryChange,
  InventoryItemType, ServiceItemType, VentaItemType,
  InventorySummary, LowStockAlert,
  SaleLineItemRef,
} from "./types";

import {
  fetchItems,
  fetchItemById,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
} from "./queries/items";

import type { InventoryItemType, InventorySummary, LowStockAlert } from "./types";
import { AppError } from "@/lib/errors";
import { getItemSchema } from "./schemas";

export { fetchItems, fetchItemById, createInventoryItem, updateInventoryItem, deleteInventoryItem };

// Backward-compatible per-category getters (used by ventas page and others)
export const getLaminas         = () => fetchItems("lamina");
export const getTornillos       = () => fetchItems("tornillo");
export const getDuretanes       = () => fetchItems("duretane");
export const getHerramientas    = () => fetchItems("herramienta");
export const getCanoas          = () => fetchItems("canoa");
export const getBajantes        = () => fetchItems("bajante");
export const getCumbreras       = () => fetchItems("cumbrera");
export const getConos           = () => fetchItems("cono");
export const getOtrosMateriales = () => fetchItems("otro_material");

const THRESHOLDS: Record<string, number> = {
  lamina: 10, tornillo: 50, duretane: 2,
  canoa: 5, bajante: 5, cumbrera: 5, cono: 5, otro_material: 3,
};

export async function getLowStockAlerts(): Promise<LowStockAlert[]> {
  const items = await fetchItems();
  const alerts: LowStockAlert[] = [];

  for (const item of items) {
    const threshold = THRESHOLDS[item.categoria];
    if (threshold !== undefined && item.cantidad < threshold) {
      alerts.push({
        type: item.categoria,
        id: item.id,
        name: item.nombre,
        cantidad: item.cantidad,
        threshold,
      });
    }
  }

  return alerts;
}

export async function getInventorySummary(): Promise<InventorySummary> {
  const items = await fetchItems();

  const byCategoria = (cat: InventoryItemType) => items.filter(i => i.categoria === cat);

  const summarize = (cat: InventoryItemType) => {
    const group = byCategoria(cat);
    return {
      total: group.reduce((s, i) => s + i.cantidad, 0),
      low_stock: group.filter(i => i.cantidad < (THRESHOLDS[cat] ?? 0)).length,
    };
  };

  const herramientas = byCategoria("herramienta");

  return {
    laminas:          summarize("lamina"),
    tornillos:        summarize("tornillo"),
    duretanes:        summarize("duretane"),
    herramientas: {
      total:   herramientas.reduce((s, i) => s + i.cantidad, 0),
      damaged: herramientas.filter(i => (i.atributos as Record<string, unknown>)?.estado === "dañado").length,
    },
    canoas:           summarize("canoa"),
    bajantes:         summarize("bajante"),
    cumbreras:        summarize("cumbrera"),
    conos:            summarize("cono"),
    otros_materiales: summarize("otro_material"),
  };
}

// ── Normalization ─────────────────────────────────────────────────────────────

function normalizeItem(type: InventoryItemType, data: Record<string, unknown>) {
  const cantidad = Number(data.cantidad ?? 0);
  const notas = (data.notas as string) || null;

  switch (type) {
    case "lamina": return {
      nombre: `${data.tipo_calibre} ${data.ancho}cm x ${data.largo}m`,
      cantidad, notas,
      precio: data.precio_unitario != null && data.precio_unitario !== "" ? Number(data.precio_unitario) : null,
      atributos: { tipo_calibre: data.tipo_calibre, ancho: Number(data.ancho), largo: Number(data.largo) },
    };
    case "tornillo": return {
      nombre: `Tornillo ${data.tipo} ${data.longitud}"`,
      cantidad, notas,
      precio: data.precio_unitario != null && data.precio_unitario !== "" ? Number(data.precio_unitario) : null,
      atributos: { tipo: data.tipo, longitud: Number(data.longitud) },
    };
    case "duretane": return {
      nombre: String(data.tipo),
      cantidad, notas,
      precio: data.precio_unitario != null && data.precio_unitario !== "" ? Number(data.precio_unitario) : null,
      atributos: { tipo: data.tipo },
    };
    case "herramienta": return {
      nombre: String(data.nombre),
      cantidad, notas,
      precio: null,
      atributos: { estado: data.estado },
    };
    case "canoa": return {
      nombre: `Canoa ${data.calibre} ${data.tamano_pulgadas}"`,
      cantidad, notas,
      precio: data.precio_por_metro != null && data.precio_por_metro !== "" ? Number(data.precio_por_metro) : null,
      atributos: { calibre: data.calibre, tamano_pulgadas: Number(data.tamano_pulgadas), longitud: Number(data.longitud) },
    };
    case "bajante": return {
      nombre: `Bajante ${data.tipo} ${data.calibre} ${data.tamano_pulgadas}"`,
      cantidad, notas,
      precio: data.precio_por_metro != null && data.precio_por_metro !== "" ? Number(data.precio_por_metro) : null,
      atributos: { tipo: data.tipo, calibre: data.calibre, tamano_pulgadas: Number(data.tamano_pulgadas), longitud: Number(data.longitud) },
    };
    case "cumbrera": return {
      nombre: `Cumbrera ${data.calibre} ${data.tamano_pulgadas}"`,
      cantidad, notas,
      precio: data.precio_por_metro != null && data.precio_por_metro !== "" ? Number(data.precio_por_metro) : null,
      atributos: { calibre: data.calibre, tamano_pulgadas: Number(data.tamano_pulgadas), longitud: Number(data.longitud) },
    };
    case "cono": return {
      nombre: `Cono ${data.longitud}m`,
      cantidad, notas,
      precio: data.precio_por_metro != null && data.precio_por_metro !== "" ? Number(data.precio_por_metro) : null,
      atributos: { longitud: Number(data.longitud) },
    };
    case "otro_material": return {
      nombre: String(data.descripcion),
      cantidad, notas,
      precio: data.precio_por_metro != null && data.precio_por_metro !== "" ? Number(data.precio_por_metro) : null,
      atributos: {
        ...(data.calibre ? { calibre: data.calibre } : {}),
        ...(data.tamano_pulgadas ? { tamano_pulgadas: Number(data.tamano_pulgadas) } : {}),
        ...(data.longitud ? { longitud: Number(data.longitud) } : {}),
      },
    };
  }
}

// ── CRUD wrappers (receive flat form data) ────────────────────────────────────

/** Rejects data the form would have rejected (negative quantities, missing names...). */
function assertValidItemData(type: InventoryItemType, data: unknown): Record<string, unknown> {
  const schema = getItemSchema(type);
  if (!schema || !data || typeof data !== "object" || !schema.safeParse(data).success) throw new AppError("INVALID_DATA");
  return data as Record<string, unknown>;
}

export async function createItem(type: InventoryItemType, data: unknown) {
  const d = assertValidItemData(type, data);
  const normalized = normalizeItem(type, d);
  return createInventoryItem({
    categoria:  type,
    ...normalized,
    created_by: (d.created_by as string) ?? null,
  });
}

export async function updateItem(type: InventoryItemType, id: string, data: unknown) {
  const d = assertValidItemData(type, data);
  const normalized = normalizeItem(type, d);
  return updateInventoryItem(id, {
    ...normalized,
    updated_by: (d.updated_by as string) ?? null,
  });
}

export async function deleteItem(type: InventoryItemType, id: string, userId?: string | null) {
  return deleteInventoryItem(id, userId);
}
