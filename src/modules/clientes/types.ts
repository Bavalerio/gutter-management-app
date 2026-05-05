export type IdTipo = "cedula" | "ruc" | "pasaporte";
export type Pais = "CR" | "PA";

export interface Cliente {
  id: string;
  nombre: string;
  telefono: string | null;
  email: string | null;
  pais: Pais;
  id_tipo: IdTipo | null;
  id_numero: string | null;
  notas: string | null;
  activo: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateClienteInput {
  nombre: string;
  telefono?: string;
  email?: string;
  pais: Pais;
  id_tipo?: IdTipo;
  id_numero?: string;
  notas?: string;
  created_by: string;
}

export interface UpdateClienteInput {
  nombre?: string;
  telefono?: string | null;
  email?: string | null;
  pais?: Pais;
  id_tipo?: IdTipo | null;
  id_numero?: string | null;
  notas?: string | null;
}
