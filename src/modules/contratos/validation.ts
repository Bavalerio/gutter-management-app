import { AppError } from "@/lib/errors";
import type { UpdateContratoInput } from "./types";

const MONEDAS = ["CRC", "USD"];
const PAISES = ["CR", "PA"];
const ID_TIPOS = ["cedula", "ruc", "pasaporte", "dimex"];
const MAX_MONTO = 9_999_999_999.99;

/** Validates the body of a create/edit contract request; throws INVALID_DATA on anything unusable. */
export function validateContratoInput(body: unknown): UpdateContratoInput {
  const b = (body ?? {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

  const cliente_nombre = text(b.cliente_nombre);
  const descripcion = text(b.descripcion);
  const monto = b.monto;
  if (!cliente_nombre || !descripcion) throw new AppError("INCOMPLETE_DATA");
  if (typeof monto !== "number" || !Number.isFinite(monto) || monto <= 0 || monto > MAX_MONTO) throw new AppError("INVALID_AMOUNT");
  if (typeof b.moneda !== "string" || !MONEDAS.includes(b.moneda)) throw new AppError("INVALID_DATA");
  if (typeof b.pais !== "string" || !PAISES.includes(b.pais)) throw new AppError("INVALID_COUNTRY");
  if (b.cliente_id_tipo != null && (typeof b.cliente_id_tipo !== "string" || !ID_TIPOS.includes(b.cliente_id_tipo))) throw new AppError("INVALID_DATA");

  const date = (v: unknown) => {
    if (v == null || v === "") return undefined;
    if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new AppError("INVALID_DATA");
    return v;
  };
  const fecha_inicio = date(b.fecha_inicio);
  const fecha_fin = date(b.fecha_fin);
  if (fecha_inicio && fecha_fin && fecha_fin < fecha_inicio) throw new AppError("INVALID_DATA");

  return {
    cliente_nombre,
    cliente_id_tipo: (b.cliente_id_tipo as string | undefined) || undefined,
    cliente_id_numero: text(b.cliente_id_numero) || undefined,
    descripcion,
    monto,
    moneda: b.moneda,
    pais: b.pais,
    fecha_inicio,
    fecha_fin,
    condiciones: text(b.condiciones) || undefined,
  };
}
