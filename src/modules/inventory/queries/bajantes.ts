import { db, schema } from "@/db";
import { eq, asc } from "drizzle-orm";
import type { Bajante, CreateBajanteInput } from "../types";

function toModel(r: typeof schema.bajantes.$inferSelect): Bajante {
  return {
    ...r,
    tipo: r.tipo as "rectangular" | "circular",
    tamano_pulgadas: Number(r.tamano_pulgadas),
    longitud: Number(r.longitud),
    cantidad: Number(r.cantidad),
    precio_por_metro: r.precio_por_metro != null ? Number(r.precio_por_metro) : null,
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
  };
}

export async function fetchBajantes(): Promise<Bajante[]> {
  const rows = await db.select().from(schema.bajantes).orderBy(asc(schema.bajantes.calibre));
  return rows.map(toModel);
}

export async function fetchBajanteById(id: string): Promise<Bajante | null> {
  const rows = await db.select().from(schema.bajantes).where(eq(schema.bajantes.id, id)).limit(1);
  return rows[0] ? toModel(rows[0]) : null;
}

export async function createBajante(input: CreateBajanteInput): Promise<Bajante> {
  const rows = await db.insert(schema.bajantes).values({
    tipo:             input.tipo,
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

export async function updateBajante(id: string, input: Partial<CreateBajanteInput>): Promise<Bajante> {
  const rows = await db.update(schema.bajantes).set({
    ...(input.tipo !== undefined && { tipo: input.tipo }),
    ...(input.calibre !== undefined && { calibre: input.calibre }),
    ...(input.tamano_pulgadas !== undefined && { tamano_pulgadas: String(input.tamano_pulgadas) }),
    ...(input.longitud !== undefined && { longitud: String(input.longitud) }),
    ...(input.cantidad !== undefined && { cantidad: String(input.cantidad) }),
    ...(input.precio_por_metro !== undefined && { precio_por_metro: input.precio_por_metro != null ? String(input.precio_por_metro) : null }),
    ...(input.notas !== undefined && { notas: input.notas }),
    updated_at: new Date(),
  }).where(eq(schema.bajantes.id, id)).returning();
  return toModel(rows[0]);
}

export async function deleteBajante(id: string): Promise<void> {
  await db.delete(schema.bajantes).where(eq(schema.bajantes.id, id));
}
