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

export interface WeeklyAttendance {
  empleados: Empleado[];
  records: AsistenciaRecord[];
  weekStart: string; // Monday YYYY-MM-DD
}
