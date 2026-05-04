export interface Lamina {
  id: string;
  tipo_calibre: string;
  ancho: 91 | 122;
  largo: number;
  cantidad: number;
  precio_unitario: number | null;
  notas: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Tornillo {
  id: string;
  tipo: "madera" | "metal";
  longitud: number;
  cantidad: number;
  precio_unitario: number | null;
  notas: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Duretane {
  id: string;
  tipo: string;
  cantidad: number;
  precio_unitario: number | null;
  notas: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Herramienta {
  id: string;
  nombre: string;
  estado: "bueno" | "regular" | "dañado";
  cantidad: number;
  notas: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Canoa {
  id: string;
  calibre: string;
  tamano_pulgadas: number;
  longitud: number;
  cantidad: number;
  precio_por_metro: number | null;
  notas: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Bajante {
  id: string;
  tipo: "rectangular" | "circular";
  calibre: string;
  tamano_pulgadas: number;
  longitud: number;
  cantidad: number;
  precio_por_metro: number | null;
  notas: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Cumbrera {
  id: string;
  calibre: string;
  tamano_pulgadas: number;
  longitud: number;
  cantidad: number;
  precio_por_metro: number | null;
  notas: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Cono {
  id: string;
  longitud: number;
  cantidad: number;
  precio_por_metro: number | null;
  notas: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface OtroMaterial {
  id: string;
  descripcion: string;
  calibre: string | null;
  tamano_pulgadas: number | null;
  longitud: number | null;
  cantidad: number;
  precio_por_metro: number | null;
  notas: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type InventoryItemType =
  | "lamina" | "tornillo" | "duretane" | "herramienta"
  | "canoa" | "bajante" | "cumbrera" | "cono" | "otro_material";

export type ServiceItemType = "soldadura" | "remodelacion" | "servicio";

export type VentaItemType = InventoryItemType | ServiceItemType;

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

export type CreateLaminaInput = Omit<Lamina, "id" | "created_at" | "updated_at">;
export type CreateTornilloInput = Omit<Tornillo, "id" | "created_at" | "updated_at">;
export type CreateDuretaneInput = Omit<Duretane, "id" | "created_at" | "updated_at">;
export type CreateHerramientaInput = Omit<Herramienta, "id" | "created_at" | "updated_at">;
export type CreateCanoaInput = Omit<Canoa, "id" | "created_at" | "updated_at">;
export type CreateBajanteInput = Omit<Bajante, "id" | "created_at" | "updated_at">;
export type CreateCumbreraInput = Omit<Cumbrera, "id" | "created_at" | "updated_at">;
export type CreateConoInput = Omit<Cono, "id" | "created_at" | "updated_at">;
export type CreateOtroMaterialInput = Omit<OtroMaterial, "id" | "created_at" | "updated_at">;

export interface SaleLineItemRef {
  item_type: InventoryItemType;
  item_id: string;
  cantidad: number;
}
