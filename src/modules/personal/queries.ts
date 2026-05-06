import { db, schema } from "@/db";
import { eq, asc, gte, lte, and } from "drizzle-orm";
import type { Empleado, AsistenciaRecord, CreateEmpleadoInput, UpdateEmpleadoInput } from "./types";

function toEmpleado(r: typeof schema.personal.$inferSelect): Empleado {
  return {
    ...r,
    salario: Number(r.salario),
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
  };
}

function toAsistencia(r: typeof schema.asistencia.$inferSelect): AsistenciaRecord {
  return {
    ...r,
    valor: Number(r.valor ?? (r.presente ? 1 : 0)),
    created_at: r.created_at.toISOString(),
  };
}

export async function fetchEmpleados(): Promise<Empleado[]> {
  const rows = await db
    .select()
    .from(schema.personal)
    .where(eq(schema.personal.activo, true))
    .orderBy(asc(schema.personal.nombre));
  return rows.map(toEmpleado);
}

export async function fetchEmpleadoById(id: string): Promise<Empleado | null> {
  const rows = await db.select().from(schema.personal).where(eq(schema.personal.id, id)).limit(1);
  return rows[0] ? toEmpleado(rows[0]) : null;
}

export async function createEmpleado(input: CreateEmpleadoInput): Promise<Empleado> {
  const rows = await db.insert(schema.personal).values({
    nombre:     input.nombre,
    puesto:     input.puesto,
    salario:    String(input.salario),
    pais:       input.pais ?? "CR",
    moneda:     input.moneda ?? "CRC",
    created_by: input.created_by ?? null,
  }).returning();
  return toEmpleado(rows[0]);
}

export async function updateEmpleado(id: string, input: UpdateEmpleadoInput): Promise<Empleado> {
  const rows = await db.update(schema.personal).set({
    ...(input.nombre  !== undefined && { nombre:  input.nombre }),
    ...(input.puesto  !== undefined && { puesto:  input.puesto }),
    ...(input.salario !== undefined && { salario: String(input.salario) }),
    ...(input.pais    !== undefined && { pais:    input.pais }),
    ...(input.moneda  !== undefined && { moneda:  input.moneda }),
    ...(input.activo  !== undefined && { activo:  input.activo }),
    updated_at: new Date(),
  }).where(eq(schema.personal.id, id)).returning();
  return toEmpleado(rows[0]);
}

export async function deleteEmpleado(id: string): Promise<void> {
  await db.update(schema.personal).set({ activo: false, updated_at: new Date() }).where(eq(schema.personal.id, id));
}

// Fetch all attendance records for a Mon–Sat week
export async function fetchWeekAttendance(weekStart: string): Promise<AsistenciaRecord[]> {
  const weekEnd = offsetDate(weekStart, 5); // Saturday
  const rows = await db
    .select()
    .from(schema.asistencia)
    .where(and(gte(schema.asistencia.fecha, weekStart), lte(schema.asistencia.fecha, weekEnd)));
  return rows.map(toAsistencia);
}

export async function upsertAsistencia(
  personalId: string,
  fecha: string,
  valor: number,
  createdBy: string,
): Promise<AsistenciaRecord> {
  const presente = valor > 0;
  const rows = await db
    .insert(schema.asistencia)
    .values({ personal_id: personalId, fecha, presente, valor: String(valor), created_by: createdBy })
    .onConflictDoUpdate({
      target: [schema.asistencia.personal_id, schema.asistencia.fecha],
      set: { presente, valor: String(valor), created_by: createdBy },
    })
    .returning();
  return toAsistencia(rows[0]);
}

function offsetDate(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
