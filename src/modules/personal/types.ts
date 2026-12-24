export interface Empleado {
  id: string;
  nombre: string;
  puesto: string;
  salario: number;
  pais: string;
  moneda: string;
  activo: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AsistenciaRecord {
  id: string;
  personal_id: string;
  fecha: string; // YYYY-MM-DD
  presente: boolean;
  valor: number;  // 0 = absent, 0.5 = half day, 1 = full day
  notas: string | null;
  created_by: string | null;
  created_at: string;
}

export type CreateEmpleadoInput = Omit<Empleado, "id" | "activo" | "created_at" | "updated_at">;
export type UpdateEmpleadoInput = Partial<Omit<Empleado, "id" | "created_at" | "updated_at">>;

export type Moneda = "CRC" | "USD";
export type Pais = "CR" | "PA";

/**
 * A salary advance: a punctual, dated payment discounted in full from the
 * Mon–Sat week its `fecha` falls into. Each advance owns exactly one linked
 * `egreso` row in `finanzas` (kept in sync on update, cascaded on delete).
 */
export interface Adelanto {
  id: string;
  personal_id: string;
  monto: number;
  moneda: Moneda;
  pais: Pais;
  fecha: string; // YYYY-MM-DD
  nota: string | null;
  created_by: string | null;
  created_at: string;
  /** id of the linked `finanzas` egreso row (null only if it was removed out-of-band) */
  finanzas_id: string | null;
}

export interface CreateAdelantoInput {
  personal_id: string;
  monto: number;
  /**
   * Always derived from the employee. Optional: if given it must equal the
   * employee's current currency, otherwise `MonedaNoCoincideError`.
   */
  moneda?: Moneda;
  /** Same rule as `moneda`, against the employee's `pais`. */
  pais?: Pais;
  /** Defaults to today (DB `current_date`) when omitted. */
  fecha?: string;
  nota?: string | null;
  created_by?: string | null;
}

/**
 * `personal_id`, `moneda` and `pais` are immutable: an advance keeps the
 * currency it was recorded in (historical accuracy, even if the employee's
 * currency later changes). Fixing those means delete + create.
 */
export type UpdateAdelantoInput = Partial<Pick<Adelanto, "monto" | "fecha" | "nota">>;

export interface WeeklyAttendance {
  empleados: Empleado[];
  records: AsistenciaRecord[];
  weekStart: string; // Monday YYYY-MM-DD
}
