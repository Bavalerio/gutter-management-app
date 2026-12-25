export type ContratoEstado = "borrador" | "firmado" | "cancelado";
export type ContratoIdTipo = "cedula" | "ruc" | "pasaporte" | "dimex";

export interface Contrato {
  id: string;
  numero: string;
  cliente_nombre: string;
  cliente_id_tipo: string | null;
  cliente_id_numero: string | null;
  descripcion: string;
  monto: number;
  moneda: string;
  pais: string;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  condiciones: string | null;
  estado: ContratoEstado;
  created_by: string | null;
  created_at: string;
}

export type UpdateContratoInput = Omit<CreateContratoInput, "created_by">;

export interface ContratoAuditEntry {
  id: string;
  contrato_id: string;
  modificado_por: string | null;
  modificado_at: string;
  campo: string;
  valor_anterior: string | null;
  valor_nuevo: string | null;
  profiles: { full_name: string | null } | null;
}

export interface CreateContratoInput {
  cliente_nombre: string;
  cliente_id_tipo?: string;
  cliente_id_numero?: string;
  descripcion: string;
  monto: number;
  moneda: string;
  pais: string;
  fecha_inicio?: string;
  fecha_fin?: string;
  condiciones?: string;
  created_by: string;
}
