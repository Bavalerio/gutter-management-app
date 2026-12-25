import { AppError } from "@/lib/errors";

const MONEDAS = ["CRC", "USD"];
const PAISES = ["CR", "PA"];
const MAX_MONTO = 9_999_999_999.99;

export interface ValidTransaction {
  tipo: "ingreso" | "egreso";
  monto: number;
  descripcion: string;
  categoria?: string;
  fecha?: string;
  moneda: "CRC" | "USD";
  pais: "CR" | "PA";
}

/** A manual ledger entry must have a known type, a positive amount and a known currency/country. */
export function validateTransactionInput(body: unknown): ValidTransaction {
  const b = (body ?? {}) as Record<string, unknown>;
  if (b.tipo !== "ingreso" && b.tipo !== "egreso") throw new AppError("INVALID_DATA");
  if (typeof b.monto !== "number" || !Number.isFinite(b.monto) || b.monto <= 0 || b.monto > MAX_MONTO) throw new AppError("INVALID_AMOUNT");
  const descripcion = typeof b.descripcion === "string" ? b.descripcion.trim() : "";
  if (!descripcion || descripcion.length > 500) throw new AppError("INCOMPLETE_DATA");
  if (typeof b.moneda !== "string" || !MONEDAS.includes(b.moneda)) throw new AppError("INVALID_DATA");
  if (typeof b.pais !== "string" || !PAISES.includes(b.pais)) throw new AppError("INVALID_COUNTRY");
  if (b.fecha != null && (typeof b.fecha !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(b.fecha))) throw new AppError("INVALID_DATA");

  return {
    tipo: b.tipo,
    monto: b.monto,
    descripcion,
    categoria: typeof b.categoria === "string" && b.categoria.trim() ? b.categoria.trim() : undefined,
    fecha: (b.fecha as string | undefined) ?? undefined,
    moneda: b.moneda as "CRC" | "USD",
    pais: b.pais as "CR" | "PA",
  };
}
