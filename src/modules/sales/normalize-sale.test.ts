import { describe, it, expect } from "vitest";
import { normalizeNewSale } from "./index";
import type { CreateVentaInput } from "./types";

const base: CreateVentaInput = {
  subtotal: 1, total: 1, moneda: "CRC", pais: "CR", created_by: "u",
  items: [{ item_type: "servicio", descripcion: "x", cantidad: 1, precio_unitario: 9000 }],
};

describe("normalizeNewSale", () => {
  it("recomputes subtotal and total from the lines, ignoring what the browser sent", () => {
    const sale = normalizeNewSale({ ...base, subtotal: 1, total: 1, items: [
      { item_type: "servicio", descripcion: "a", cantidad: 2, precio_unitario: 1500.555 },
      { item_type: "servicio", descripcion: "b", cantidad: 1, precio_unitario: 100 },
    ] });
    expect(sale.total).toBe(3101.12);
    expect(sale.subtotal).toBe(3101.12);
  });

  it.each([
    ["no items", { items: [] }],
    ["negative price", { items: [{ item_type: "servicio", descripcion: "x", cantidad: 1, precio_unitario: -5 }] }],
    ["zero quantity", { items: [{ item_type: "servicio", descripcion: "x", cantidad: 0, precio_unitario: 5 }] }],
    ["NaN quantity", { items: [{ item_type: "servicio", descripcion: "x", cantidad: Number.NaN, precio_unitario: 5 }] }],
    ["string price", { items: [{ item_type: "servicio", descripcion: "x", cantidad: 1, precio_unitario: "5" as never }] }],
    ["unknown currency", { moneda: "EUR" as never }],
    ["unknown country", { pais: "MX" as never }],
    ["unknown type", { tipo: "recibo" as never }],
  ])("rejects %s", (_name, patch) => {
    expect(() => normalizeNewSale({ ...base, ...patch })).toThrow();
  });
});
