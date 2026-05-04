import { db, schema } from "@/db";
import { eq, asc } from "drizzle-orm";
import type { Canoa, CreateCanoaInput } from "../types";

function toModel(r: typeof schema.canoas.$inferSelect): Canoa {
  return {
    ...r,
    tamano_pulgadas: Number(r.tamano_pulgadas),
    longitud: Number(r.longitud),
    cantidad: Number(r.cantidad),
    precio_por_metro: r.precio_por_metro != null ? Number(r.precio_por_metro) : null,
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
  };
}

export async function fetchCanoas(): Promise<Canoa[]> {
  const rows = await db.select().from(schema.canoas).orderBy(asc(schema.canoas.calibre));
  return rows.map(toModel);
}

export async function fetchCanoaById(id: string): Promise<Canoa | null> {
  const rows = await db.select().from(schema.canoas).where(eq(schema.canoas.id, id)).limit(1);
  return rows[0] ? toModel(rows[0]) : null;
}

export async function createCanoa(input: CreateCanoaInput): Promise<Canoa> {
  const rows = await db.insert(schema.canoas).values({
    calibre:          input.calibre,
    tamano_pulgadas:  String(input.tamano_pulgadas),
    longitud:         String(input.longitud),
    cantidad:         String(input.cantidad),
    precio_por_metro: input.precio_por_metro != null ? String(input.precio_por_metro) : null,
    notas:            input.notas ?? null,
    created_by:       input.created_by ?? null,
  }).returning();
  return toModel(rows[0]);
}

export async function updateCanoa(id: string, input: Partial<CreateCanoaInput>): Promise<Canoa> {
  const rows = await db.update(schema.canoas).set({
    ...(input.calibre !== undefined && { calibre: input.calibre }),
    ...(input.tamano_pulgadas !== undefined && { tamano_pulgadas: String(input.tamano_pulgadas) }),
    ...(input.longitud !== undefined && { longitud: String(input.longitud) }),
    ...(input.cantidad !== undefined && { cantidad: String(input.cantidad) }),
    ...(input.precio_por_metro !== undefined && { precio_por_metro: input.precio_por_metro != null ? String(input.precio_por_metro) : null }),
    ...(input.notas !== undefined && { notas: input.notas }),
    updated_at: new Date(),
  }).where(eq(schema.canoas.id, id)).returning();
  return toModel(rows[0]);
}

export async function deleteCanoa(id: string): Promise<void> {
  await db.delete(schema.canoas).where(eq(schema.canoas.id, id));
}
