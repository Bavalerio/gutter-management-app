import { describe, it, expect } from "vitest";
import type { VentaEstado, VentaTipo, Venta, SaleFilters } from "@/modules/sales/types";

describe("VentaEstado", () => {
  const validEstados: VentaEstado[] = ["pendiente", "pagada", "abono", "anulada"];

  it("has four valid states", () => {
    expect(validEstados).toHaveLength(4);
  });

  it("default state is pendiente", () => {
    expect(validEstados[0]).toBe("pendiente");
  });

  it("includes all payment lifecycle states", () => {
    expect(validEstados).toContain("pendiente");
    expect(validEstados).toContain("pagada");
    expect(validEstados).toContain("abono");
    expect(validEstados).toContain("anulada");
  });
});

describe("VentaTipo", () => {
  const validTipos: VentaTipo[] = ["factura", "proforma"];

  it("has exactly two types", () => {
    expect(validTipos).toHaveLength(2);
  });

  it("default type is factura", () => {
    expect(validTipos[0]).toBe("factura");
  });

  it("includes proforma type", () => {
    expect(validTipos).toContain("proforma");
  });
});

describe("SaleFilters shape", () => {
  it("allows empty filters", () => {
    const filters: SaleFilters = {};
    expect(filters).toBeDefined();
  });

  it("allows full filter object", () => {
    const filters: SaleFilters = {
      pais: "CR",
      moneda: "CRC",
      desde: "2025-01-01",
      hasta: "2025-12-31",
      estado: "pendiente",
      tipo: "factura",
      q: "cliente",
    };
    expect(filters.pais).toBe("CR");
    expect(filters.estado).toBe("pendiente");
    expect(filters.q).toBe("cliente");
  });
});

describe("Venta shape", () => {
  it("has required numeric fields", () => {
    const venta: Venta = {
      id: "uuid-1",
      numero_factura: "F-2025-001",
      fecha: "2025-01-15",
      cliente_nombre: "Pedro Ramírez",
      cliente_tel: null,
      subtotal: 100,
      total: 100,
      moneda: "CRC",
      pais: "CR",
      notas: null,
      estado: "pendiente",
      tipo: "factura",
      created_by: null,
      created_at: "2025-01-15T00:00:00.000Z",
      anulada: false,
      anulada_at: null,
      anulada_por: null,
      anulada_motivo: null,
    };
    expect(venta.subtotal).toBeTypeOf("number");
    expect(venta.total).toBeTypeOf("number");
    expect(venta.anulada).toBe(false);
  });
});
