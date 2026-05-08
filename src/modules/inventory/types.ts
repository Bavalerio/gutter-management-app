export type InventoryItemType =
  | "lamina" | "tornillo" | "duretane" | "herramienta"
  | "canoa" | "bajante" | "cumbrera" | "cono" | "otro_material";

export type ServiceItemType = "soldadura" | "remodelacion" | "servicio";

export type VentaItemType = InventoryItemType | ServiceItemType;

export interface InventoryItem {
  id: string;
  categoria: InventoryItemType;
  nombre: string;
  cantidad: number;
  precio: number | null;
  atributos: Record<string, unknown>;
  notas: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface InventoryChange {
  id: string;
  item_id: string;
  changed_by: string | null;
  accion: "crear" | "actualizar" | "eliminar";
  snapshot: Record<string, unknown>;
  created_at: string;
}

export interface SaleLineItemRef {
  item_type: InventoryItemType;
  item_id: string;
  cantidad: number;
}

export interface LowStockAlert {
  type: InventoryItemType;
  id: string;
  name: string;
  cantidad: number;
  threshold: number;
}

export interface InventorySummary {
  laminas: { total: number; low_stock: number };
  tornillos: { total: number; low_stock: number };
  duretanes: { total: number; low_stock: number };
  herramientas: { total: number; damaged: number };
  canoas: { total: number; low_stock: number };
  bajantes: { total: number; low_stock: number };
  cumbreras: { total: number; low_stock: number };
  conos: { total: number; low_stock: number };
  otros_materiales: { total: number; low_stock: number };
}
