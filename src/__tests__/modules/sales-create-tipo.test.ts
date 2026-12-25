import { describe, it, expect, vi, beforeEach } from "vitest";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/db", () => ({ db: { execute }, schema: {} }));

import { insertSaleAtomic } from "@/modules/sales/queries";
import type { CreateVentaInput } from "@/modules/sales/types";

const base: CreateVentaInput = {
  fecha: "2026-12-25",
  subtotal: 100,
  total: 100,
  moneda: "CRC",
  pais: "CR",
  created_by: "user_1",
  items: [{ item_type: "servicio", descripcion: "Instalación", cantidad: 1, precio_unitario: 100 }],
};

function sentVentaPayload(): { tipo?: string } {
  const params = (execute.mock.calls[0][0] as { queryChunks: unknown[] }).queryChunks
    .map(c => (c && typeof c === "object" && "value" in c ? (c as { value: unknown }).value : c))
    .flat()
    .filter((c): c is string => typeof c === "string" && c.startsWith("{") && c.includes("created_by"));
  return JSON.parse(params[0]);
}

describe("insertSaleAtomic tipo", () => {
  beforeEach(() => {
    execute.mockReset();
    execute.mockResolvedValue([{ create_sale_atomic: "venta-id" }]);
  });

  it("sends proforma tipo to create_sale_atomic", async () => {
    await insertSaleAtomic({ ...base, tipo: "proforma" });
    expect(sentVentaPayload().tipo).toBe("proforma");
  });

  it("defaults tipo to factura", async () => {
    await insertSaleAtomic(base);
    expect(sentVentaPayload().tipo).toBe("factura");
  });
});
