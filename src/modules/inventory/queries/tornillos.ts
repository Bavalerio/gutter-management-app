import { db, schema } from "@/db";
import { eq, asc } from "drizzle-orm";
import type { Tornillo, CreateTornilloInput } from "../types";

function toModel(r: typeof schema.tornillos.$inferSelect): Tornillo {
  return {
    ...r,
    tipo: r.tipo as "madera" | "metal",
    longitud: Number(r.longitud),
    cantidad: Number(r.cantidad),
    precio_unitario: r.precio_unitario != null ? Number(r.precio_unitario) : null,
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
  };
}

export async function fetchTornillos(): Promise<Tornillo[]> {
  const rows = await db.select().from(schema.tornillos).orderBy(asc(schema.tornillos.tipo));
  return rows.map(toModel);
}

export async function fetchTornilloById(id: string): Promise<Tornillo | null> {
  const rows = await db.select().from(schema.tornillos).where(eq(schema.tornillos.id, id)).limit(1);
  return rows[0] ? toModel(rows[0]) : null;
}

export async function createTornillo(input: CreateTornilloInput): Promise<Tornillo> {
  const rows = await db.insert(schema.tornillos).values({
    tipo:            input.tipo,
    longitud:        String(input.longitud),
    cantidad:        input.cantidad,
    precio_unitario: input.precio_unitario != null ? String(input.precio_unitario) : null,
    notas:           input.notas ?? null,
    created_by:      input.created_by ?? null,
  }).returning();
  return toModel(rows[0]);
}

export async function updateTornillo(id: string, input: Partial<CreateTornilloInput>): Promise<Tornillo> {
  const rows = await db.update(schema.tornillos).set({
    ...(input.tipo !== undefined && { tipo: input.tipo }),
    ...(input.longitud !== undefined && { longitud: String(input.longitud) }),
    ...(input.cantidad !== undefined && { cantidad: input.cantidad }),
    ...(input.precio_unitario !== undefined && { precio_unitario: input.precio_unitario != null ? String(input.precio_unitario) : null }),
    ...(input.notas !== undefined && { notas: input.notas }),
    updated_at: new Date(),
  }).where(eq(schema.tornillos.id, id)).returning();
  return toModel(rows[0]);
}

export async function deleteTornillo(id: string): Promise<void> {
  await db.delete(schema.tornillos).where(eq(schema.tornillos.id, id));
}
