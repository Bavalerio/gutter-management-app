import { z } from "zod";
import type { InventoryItemType } from "./types";

/**
 * Validation of the flat item form data. Pure (no DB), shared by the form and the API so
 * the server rejects what the browser would: negative quantities, missing names, etc.
 */
const schemaLamina = z.object({
  tipo_calibre: z.string().min(1, "Requerido"),
  ancho: z.coerce.number().refine(v => v === 91 || v === 122, "Debe ser 91 o 122"),
  largo: z.coerce.number().positive("Debe ser mayor a 0"),
  cantidad: z.coerce.number().int().min(0),
  precio_unitario: z.coerce.number().min(0).optional(),
  notas: z.string().optional(),
});

const schemaTornillo = z.object({
  tipo: z.enum(["madera", "metal"]),
  longitud: z.coerce.number().positive("Debe ser mayor a 0"),
  cantidad: z.coerce.number().int().min(0),
  precio_unitario: z.coerce.number().min(0).optional(),
  notas: z.string().optional(),
});

const schemaDuretane = z.object({
  tipo: z.string().min(1, "Requerido"),
  cantidad: z.coerce.number().int().min(0),
  precio_unitario: z.coerce.number().min(0).optional(),
  notas: z.string().optional(),
});

const schemaHerramienta = z.object({
  nombre: z.string().min(1, "Requerido"),
  estado: z.enum(["bueno", "regular", "dañado"]),
  cantidad: z.coerce.number().int().min(0),
  notas: z.string().optional(),
});

const schemaPorMetro = z.object({
  calibre: z.string().min(1, "Requerido"),
  tamano_pulgadas: z.coerce.number().positive("Debe ser mayor a 0"),
  longitud: z.coerce.number().positive("Debe ser mayor a 0"),
  cantidad: z.coerce.number().min(0),
  precio_por_metro: z.coerce.number().min(0).optional(),
  notas: z.string().optional(),
});

const schemaBajante = schemaPorMetro.extend({
  tipo: z.enum(["rectangular", "circular"]),
});

const schemaCono = z.object({
  longitud: z.coerce.number().positive("Debe ser mayor a 0"),
  cantidad: z.coerce.number().min(0),
  precio_por_metro: z.coerce.number().min(0).optional(),
  notas: z.string().optional(),
});

const schemaOtro = z.object({
  descripcion: z.string().min(1, "Requerido"),
  calibre: z.string().optional(),
  tamano_pulgadas: z.coerce.number().positive().optional(),
  longitud: z.coerce.number().positive().optional(),
  cantidad: z.coerce.number().min(0),
  precio_por_metro: z.coerce.number().min(0).optional(),
  notas: z.string().optional(),
});

export function getItemSchema(type: InventoryItemType) {
  const schemas: Record<InventoryItemType, z.ZodObject> = {
    lamina: schemaLamina, tornillo: schemaTornillo, duretane: schemaDuretane,
    herramienta: schemaHerramienta, canoa: schemaPorMetro, bajante: schemaBajante,
    cumbrera: schemaPorMetro, cono: schemaCono, otro_material: schemaOtro,
  };
  return schemas[type];
}

