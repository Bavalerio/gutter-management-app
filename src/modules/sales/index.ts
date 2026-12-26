// PUBLIC INTERFACE — only import from this file
export type {
  Venta, VentaItem, CreateVentaInput, CreateVentaItemInput, AddVentaItemInput,
  UpdateSaleHeaderInput, VentaAuditLog,
  SaleFilters, SalesSummary, Moneda, Pais, VentaEstado, VentaTipo,
} from "./types";

import {
  fetchSales, fetchSaleById, insertSaleAtomic, fetchSalesSummary,
  updateSaleHeader, updateItemPrice, fetchAuditLog,
  voidSale, addVentaItem, updateVentaEstado, convertProformaToSale,
} from "./queries";
import type { CreateVentaInput, SaleFilters } from "./types";
import { AppError } from "@/lib/errors";
import { MAX_AMOUNT, assertValidLineAmounts, round2 } from "./amounts";

export const getSales        = (filters?: SaleFilters) => fetchSales(filters);
export const getSaleById     = (id: string) => fetchSaleById(id);
export const getSalesSummary = fetchSalesSummary;
export const getAuditLog     = (ventaId: string) => fetchAuditLog(ventaId);
export const editSaleHeader  = updateSaleHeader;
export const editItemPrice   = updateItemPrice;
export const anularVenta     = voidSale;
export const agregarLinea    = addVentaItem;
export const cambiarEstado   = updateVentaEstado;
export const convertirProforma = convertProformaToSale;

const MONEDAS = ["CRC", "USD"];
const PAISES = ["CR", "PA"];
const TIPOS = ["factura", "proforma"];

/**
 * The server is the source of truth for money: line values are validated and the
 * subtotal/total are recomputed from them, whatever the browser sent.
 */
export function normalizeNewSale(input: CreateVentaInput): CreateVentaInput {
  if (!Array.isArray(input.items) || input.items.length === 0) throw new AppError("SALE_NEEDS_ITEM");
  if (!MONEDAS.includes(input.moneda) || !PAISES.includes(input.pais) || (input.tipo !== undefined && !TIPOS.includes(input.tipo))) {
    throw new AppError("INVALID_DATA");
  }

  const items = input.items.map(item => ({ ...item, ...assertValidLineAmounts(item.cantidad, item.precio_unitario) }));

  const total = round2(items.reduce((sum, i) => sum + round2(i.cantidad * i.precio_unitario), 0));
  if (total > MAX_AMOUNT) throw new AppError("INVALID_AMOUNT");
  return { ...input, items, subtotal: total, total };
}

export async function createSale(input: CreateVentaInput): Promise<string> {
  return insertSaleAtomic(normalizeNewSale(input));
}
