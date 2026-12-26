import { AppError } from "@/lib/errors";

/** NUMERIC(12,2) upper bound. */
export const MAX_AMOUNT = 9_999_999_999.99;

export const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * A sale line needs a finite quantity > 0 and a finite price >= 0, both within the column range.
 * Shared by new sales and by lines added later so both reject bad input with 400 INVALID_AMOUNT
 * (the database CHECK would otherwise surface as a 500).
 */
export function assertValidLineAmounts(cantidad: unknown, precioUnitario: unknown): { cantidad: number; precio_unitario: number } {
  const valid =
    typeof cantidad === "number" && Number.isFinite(cantidad) && cantidad > 0 && cantidad <= MAX_AMOUNT &&
    typeof precioUnitario === "number" && Number.isFinite(precioUnitario) && precioUnitario >= 0 && precioUnitario <= MAX_AMOUNT;
  if (!valid) throw new AppError("INVALID_AMOUNT");
  return { cantidad: round2(cantidad as number), precio_unitario: round2(precioUnitario as number) };
}
