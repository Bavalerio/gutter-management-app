import { db, schema } from "@/db";
import { eq, asc } from "drizzle-orm";
import type { OtroMaterial, CreateOtroMaterialInput } from "../types";

function toModel(r: typeof schema.otrosMateriales.$inferSelect): OtroMaterial {
  return {
    ...r,
    tamano_pulgadas: r.tamano_pulgadas != null ? Number(r.tamano_pulgadas) : null,
    longitud: r.longitud != null ? Number(r.longitud) : null,
    cantidad: Number(r.cantidad),
    precio_por_metro: r.precio_por_metro != null ? Number(r.precio_por_metro) : null,
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
  };
}

export async function fetchOtrosMateriales(): Promise<OtroMaterial[]> {
  const rows = await db.select().from(schema.otrosMateriales).orderBy(asc(schema.otrosMateriales.descripcion));
  return rows.map(toModel);
}

export async function fetchOtroMaterialById(id: string): Promise<OtroMaterial | null> {
  const rows = await db.select().from(schema.otrosMateriales).where(eq(schema.otrosMateriales.id, id)).limit(1);
  return rows[0] ? toModel(rows[0]) : null;
}

export async function createOtroMaterial(input: CreateOtroMaterialInput): Promise<OtroMaterial> {
  const rows = await db.insert(schema.otrosMateriales).values({
    descripcion:      input.descripcion,
    calibre:          input.calibre ?? null,
    tamano_pulgadas:  input.tamano_pulgadas != null ? String(input.tamano_pulgadas) : null,
    longitud:         input.longitud != null ? String(input.longitud) : null,
    cantidad:         String(input.cantidad),
    precio_por_metro: input.precio_por_metro != null ? String(input.precio_por_metro) : null,
    notas:            input.notas ?? null,
    created_by:       input.created_by ?? null,
  }).returning();
  return toModel(rows[0]);
}

export async function updateOtroMaterial(id: string, input: Partial<CreateOtroMaterialInput>): Promise<OtroMaterial> {
  const rows = await db.update(schema.otrosMateriales).set({
    ...(input.descripcion !== undefined && { descripcion: input.descripcion }),
    ...(input.calibre !== undefined && { calibre: input.calibre }),
    ...(input.tamano_pulgadas !== undefined && { tamano_pulgadas: input.tamano_pulgadas != null ? String(input.tamano_pulgadas) : null }),
    ...(input.longitud !== undefined && { longitud: input.longitud != null ? String(input.longitud) : null }),
    ...(input.cantidad !== undefined && { cantidad: String(input.cantidad) }),
    ...(input.precio_por_metro !== undefined && { precio_por_metro: input.precio_por_metro != null ? String(input.precio_por_metro) : null }),
    ...(input.notas !== undefined && { notas: input.notas }),
    updated_at: new Date(),
  }).where(eq(schema.otrosMateriales.id, id)).returning();
  return toModel(rows[0]);
}

export async function deleteOtroMaterial(id: string): Promise<void> {
  await db.delete(schema.otrosMateriales).where(eq(schema.otrosMateriales.id, id));
}
