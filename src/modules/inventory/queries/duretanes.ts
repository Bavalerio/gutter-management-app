import { db, schema } from "@/db";
import { eq, asc } from "drizzle-orm";
import type { Duretane, CreateDuretaneInput } from "../types";

function toModel(r: typeof schema.duretanes.$inferSelect): Duretane {
  return {
    ...r,
    cantidad: Number(r.cantidad),
    precio_unitario: r.precio_unitario != null ? Number(r.precio_unitario) : null,
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
  };
}

export async function fetchDuretanes(): Promise<Duretane[]> {
  const rows = await db.select().from(schema.duretanes).orderBy(asc(schema.duretanes.tipo));
  return rows.map(toModel);
}

export async function fetchDuretaneById(id: string): Promise<Duretane | null> {
  const rows = await db.select().from(schema.duretanes).where(eq(schema.duretanes.id, id)).limit(1);
  return rows[0] ? toModel(rows[0]) : null;
}

export async function createDuretane(input: CreateDuretaneInput): Promise<Duretane> {
  const rows = await db.insert(schema.duretanes).values({
    tipo:            input.tipo,
    cantidad:        input.cantidad,
    precio_unitario: input.precio_unitario != null ? String(input.precio_unitario) : null,
    notas:           input.notas ?? null,
    created_by:      input.created_by ?? null,
  }).returning();
  return toModel(rows[0]);
}

export async function updateDuretane(id: string, input: Partial<CreateDuretaneInput>): Promise<Duretane> {
  const rows = await db.update(schema.duretanes).set({
    ...(input.tipo !== undefined && { tipo: input.tipo }),
    ...(input.cantidad !== undefined && { cantidad: input.cantidad }),
    ...(input.precio_unitario !== undefined && { precio_unitario: input.precio_unitario != null ? String(input.precio_unitario) : null }),
    ...(input.notas !== undefined && { notas: input.notas }),
    updated_at: new Date(),
  }).where(eq(schema.duretanes.id, id)).returning();
  return toModel(rows[0]);
}

export async function deleteDuretane(id: string): Promise<void> {
  await db.delete(schema.duretanes).where(eq(schema.duretanes.id, id));
}
