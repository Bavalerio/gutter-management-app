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

export async function createSale(input: CreateVentaInput): Promise<string> {
  if (!input.items || input.items.length === 0) {
    throw new AppError("SALE_NEEDS_ITEM");
  }
  return insertSaleAtomic(input);
}
