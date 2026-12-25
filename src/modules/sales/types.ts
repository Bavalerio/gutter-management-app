export type Moneda = "CRC" | "USD";
export type Pais = "CR" | "PA";
export type VentaEstado = "pendiente" | "pagada" | "abono" | "anulada";
export type VentaTipo = "factura" | "proforma";

export interface VentaItem {
  id: string;
  venta_id: string;
  item_type: string;
  item_id: string | null;
  descripcion: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
}

export interface Venta {
  id: string;
  numero_factura: string;
  fecha: string;
  cliente_nombre: string | null;
  cliente_tel: string | null;
  subtotal: number;
  total: number;
  moneda: Moneda;
  pais: Pais;
  notas: string | null;
  estado: VentaEstado;
  tipo: VentaTipo;
  created_by: string | null;
  created_at: string;
  anulada: boolean;
  anulada_at: string | null;
  anulada_por: string | null;
  anulada_motivo: string | null;
  venta_items?: VentaItem[];
}

export interface AddVentaItemInput {
  item_type: string;
  /** Inventory row; required for material line types, ignored for services. */
  item_id?: string;
  descripcion: string;
  cantidad: number;
  precio_unitario: number;
}

export interface VentaAuditLog {
  id: string;
  venta_id: string;
  modificado_por: string | null;
  modificado_at: string;
  campo: string;
  valor_anterior: string | null;
  valor_nuevo: string | null;
  motivo: string | null;
  profiles?: { full_name: string | null } | null;
}

export interface CreateVentaItemInput {
  item_type: string;
  item_id?: string;
  descripcion: string;
  cantidad: number;
  precio_unitario: number;
}

export interface CreateVentaInput {
  fecha?: string;
  cliente_nombre?: string;
  cliente_tel?: string;
  subtotal: number;
  total: number;
  moneda: Moneda;
  pais: Pais;
  notas?: string;
  tipo?: VentaTipo;
  created_by: string;
  items: CreateVentaItemInput[];
}

export interface UpdateSaleHeaderInput {
  cliente_nombre?: string | null;
  cliente_tel?: string | null;
  notas?: string | null;
}

export interface SaleFilters {
  pais?: Pais;
  moneda?: Moneda;
  desde?: string;
  hasta?: string;
  estado?: VentaEstado;
  tipo?: VentaTipo;
  q?: string;
}

export interface SalesSummary {
  total_ventas: number;
  num_ventas: number;
  por_pais: Record<Pais, { total: number; count: number; moneda: Moneda }>;
}
