import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import type { Cono, CreateConoInput } from "../types";

function toModel(r: typeof schema.conos.$inferSelect): Cono {
  return {
    ...r,
    longitud: Number(r.longitud),
    cantidad: Number(r.cantidad),
    precio_por_metro: r.precio_por_metro != null ? Number(r.precio_por_metro) : null,
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
  };
}

export async function fetchConos(): Promise<Cono[]> {
  const rows = await db.select().from(schema.conos);
  return rows.map(toModel);
}

export async function fetchConoById(id: string): Promise<Cono | null> {
  const rows = await db.select().from(schema.conos).where(eq(schema.conos.id, id)).limit(1);
  return rows[0] ? toModel(rows[0]) : null;
}

export async function createCono(input: CreateConoInput): Promise<Cono> {
  const rows = await db.insert(schema.conos).values({
    longitud:         String(input.longitud),
    cantidad:         String(input.cantidad),
    precio_por_metro: input.precio_por_metro != null ? String(input.precio_por_metro) : null,
    notas:            input.notas ?? null,
    created_by:       input.created_by ?? null,
  }).returning();
  return toModel(rows[0]);
}

export async function updateCono(id: string, input: Partial<CreateConoInput>): Promise<Cono> {
  const rows = await db.update(schema.conos).set({
    ...(input.longitud !== undefined && { longitud: String(input.longitud) }),
    ...(input.cantidad !== undefined && { cantidad: String(input.cantidad) }),
    ...(input.precio_por_metro !== undefined && { precio_por_metro: input.precio_por_metro != null ? String(input.precio_por_metro) : null }),
    ...(input.notas !== undefined && { notas: input.notas }),
    updated_at: new Date(),
  }).where(eq(schema.conos.id, id)).returning();
  return toModel(rows[0]);
}

export async function deleteCono(id: string): Promise<void> {
  await db.delete(schema.conos).where(eq(schema.conos.id, id));
}
