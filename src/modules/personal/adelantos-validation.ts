/**
 * Zod schemas for the `/api/adelantos` contract. No DB imports, so the
 * frontend can reuse them (e.g. with react-hook-form's zodResolver).
 */
import { z } from "zod";

/** NUMERIC(12,2) upper bound. */
const MONTO_MAX = 9_999_999_999.99;

const fechaSchema = z.string().date("Fecha inválida, use YYYY-MM-DD");
const montoSchema = z
  .number({ required_error: "El monto es requerido", invalid_type_error: "El monto debe ser un número" })
  .finite("El monto debe ser un número")
  .positive("El monto debe ser mayor a 0")
  .max(MONTO_MAX, "El monto excede el máximo permitido");
const monedaSchema = z.enum(["CRC", "USD"]);
const paisSchema = z.enum(["CR", "PA"]);
const notaSchema = z
  .string()
  .trim()
  .max(500, "La nota no puede exceder 500 caracteres")
  .nullable()
  .transform(v => (v === "" ? null : v));
const uuidSchema = z.string().uuid("Identificador inválido");

/**
 * POST body. `moneda`/`pais` are always taken from the employee; they may be
 * sent, but a value different from the employee's is rejected (400) rather
 * than silently converted. `fecha` defaults to today.
 */
export const createAdelantoSchema = z.object({
  personal_id: uuidSchema,
  monto:       montoSchema,
  moneda:      monedaSchema.optional(),
  pais:        paisSchema.optional(),
  fecha:       fechaSchema.optional(),
  nota:        notaSchema.optional(),
});

/**
 * PUT body: `{ id, data }` (same envelope as `/api/personal`).
 * `personal_id`, `moneda` and `pais` are immutable; sending them is a 400.
 */
export const updateAdelantoSchema = z.object({
  id: uuidSchema,
  data: z
    .object({
      monto: montoSchema.optional(),
      fecha: fechaSchema.optional(),
      nota:  notaSchema.optional(),
    })
    .strict()
    .refine(d => Object.keys(d).length > 0, "Debe indicar al menos un campo a actualizar"),
});

/** DELETE body. */
export const deleteAdelantoSchema = z.object({ id: uuidSchema });

function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** GET query string. `week_end` defaults to `week_start + 5` (Mon → Sat). */
export const adelantosQuerySchema = z
  .object({
    week_start:  fechaSchema,
    week_end:    fechaSchema.optional(),
    personal_id: uuidSchema.optional(),
  })
  .transform(q => ({ ...q, week_end: q.week_end ?? addDays(q.week_start, 5) }))
  .refine(q => q.week_end >= q.week_start, {
    message: "week_end debe ser igual o posterior a week_start",
    path: ["week_end"],
  });

export type CreateAdelantoBody = z.infer<typeof createAdelantoSchema>;
export type UpdateAdelantoBody = z.infer<typeof updateAdelantoSchema>;
export type AdelantosQuery = z.infer<typeof adelantosQuerySchema>;
