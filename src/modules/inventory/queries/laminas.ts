import { db, schema } from "@/db";
import { eq, asc } from "drizzle-orm";
import type { Lamina, CreateLaminaInput } from "../types";

function toModel(r: typeof schema.laminas.$inferSelect): Lamina {
  return {
    ...r,
    ancho: r.ancho as 91 | 122,
    largo: Number(r.largo),
    cantidad: Number(r.cantidad),
    precio_unitario: r.precio_unitario != null ? Number(r.precio_unitario) : null,
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
  };
}

export async function fetchLaminas(): Promise<Lamina[]> {
  const rows = await db.select().from(schema.laminas).orderBy(asc(schema.laminas.tipo_calibre));
  return rows.map(toModel);
}

export async function fetchLaminaById(id: string): Promise<Lamina | null> {
  const rows = await db.select().from(schema.laminas).where(eq(schema.laminas.id, id)).limit(1);
  return rows[0] ? toModel(rows[0]) : null;
}

export async function createLamina(input: CreateLaminaInput): Promise<Lamina> {
  const rows = await db.insert(schema.laminas).values({
    tipo_calibre:    input.tipo_calibre,
    ancho:           input.ancho,
    largo:           String(input.largo),
    cantidad:        input.cantidad,
    precio_unitario: input.precio_unitario != null ? String(input.precio_unitario) : null,
    notas:           input.notas ?? null,
    created_by:      input.created_by ?? null,
  }).returning();
  return toModel(rows[0]);
}

export async function updateLamina(id: string, input: Partial<CreateLaminaInput>): Promise<Lamina> {
  const rows = await db.update(schema.laminas).set({
    ...(input.tipo_calibre !== undefined && { tipo_calibre: input.tipo_calibre }),
    ...(input.ancho !== undefined && { ancho: input.ancho }),
    ...(input.largo !== undefined && { largo: String(input.largo) }),
    ...(input.cantidad !== undefined && { cantidad: input.cantidad }),
    ...(input.precio_unitario !== undefined && { precio_unitario: input.precio_unitario != null ? String(input.precio_unitario) : null }),
    ...(input.notas !== undefined && { notas: input.notas }),
    updated_at: new Date(),
  }).where(eq(schema.laminas.id, id)).returning();
  return toModel(rows[0]);
}

export async function deleteLamina(id: string): Promise<void> {
  await db.delete(schema.laminas).where(eq(schema.laminas.id, id));
}
