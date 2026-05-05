import { db, schema } from "@/db";
import { eq, asc } from "drizzle-orm";
import type { Herramienta, CreateHerramientaInput } from "../types";

function toModel(r: typeof schema.herramientas.$inferSelect): Herramienta {
  return {
    ...r,
    estado: r.estado as "bueno" | "regular" | "dañado",
    cantidad: Number(r.cantidad),
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
  };
}

export async function fetchHerramientas(): Promise<Herramienta[]> {
  const rows = await db.select().from(schema.herramientas).orderBy(asc(schema.herramientas.nombre));
  return rows.map(toModel);
}

export async function fetchHerramientaById(id: string): Promise<Herramienta | null> {
  const rows = await db.select().from(schema.herramientas).where(eq(schema.herramientas.id, id)).limit(1);
  return rows[0] ? toModel(rows[0]) : null;
}

export async function createHerramienta(input: CreateHerramientaInput): Promise<Herramienta> {
  const rows = await db.insert(schema.herramientas).values({
    nombre:     input.nombre,
    estado:     input.estado,
    cantidad:   input.cantidad,
    notas:      input.notas ?? null,
    created_by: input.created_by ?? null,
  }).returning();
  return toModel(rows[0]);
}

export async function updateHerramienta(id: string, input: Partial<CreateHerramientaInput>): Promise<Herramienta> {
  const rows = await db.update(schema.herramientas).set({
    ...(input.nombre !== undefined && { nombre: input.nombre }),
    ...(input.estado !== undefined && { estado: input.estado }),
    ...(input.cantidad !== undefined && { cantidad: input.cantidad }),
    ...(input.notas !== undefined && { notas: input.notas }),
    updated_at: new Date(),
  }).where(eq(schema.herramientas.id, id)).returning();
  return toModel(rows[0]);
}

export async function deleteHerramienta(id: string): Promise<void> {
  await db.delete(schema.herramientas).where(eq(schema.herramientas.id, id));
}
