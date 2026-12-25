import { describe, it, expect } from "vitest";
import { diffContrato } from "@/modules/contratos/diff";
import type { Contrato } from "@/modules/contratos/types";

const current: Contrato = {
  id: "c1", numero: "C-2026-001", cliente_nombre: "Juan", cliente_id_tipo: "cedula", cliente_id_numero: "1-111",
  descripcion: "Techo", monto: 1000, moneda: "CRC", pais: "CR", fecha_inicio: "2026-01-01", fecha_fin: null,
  condiciones: null, estado: "borrador", created_by: "u1", created_at: "2026-01-01T00:00:00Z",
};
const same = {
  cliente_nombre: "Juan", cliente_id_tipo: "cedula", cliente_id_numero: "1-111", descripcion: "Techo",
  monto: 1000, moneda: "CRC", pais: "CR", fecha_inicio: "2026-01-01",
};

describe("diffContrato", () => {
  it("returns nothing when no tracked field changed", () => {
    expect(diffContrato(current, same)).toEqual([]);
  });

  it("reports each changed field with old and new value", () => {
    const changes = diffContrato(current, { ...same, monto: 1500, descripcion: "Techo y canoas" });
    expect(changes).toEqual([
      { campo: "descripcion", valor_anterior: "Techo", valor_nuevo: "Techo y canoas" },
      { campo: "monto", valor_anterior: "1000", valor_nuevo: "1500" },
    ]);
  });

  it("treats empty and missing optional values as the same", () => {
    expect(diffContrato(current, { ...same, condiciones: "" })).toEqual([]);
  });

  it("records a field being cleared or filled", () => {
    const changes = diffContrato(current, { ...same, cliente_id_tipo: undefined, fecha_fin: "2026-12-31" });
    expect(changes).toContainEqual({ campo: "cliente_id_tipo", valor_anterior: "cedula", valor_nuevo: null });
    expect(changes).toContainEqual({ campo: "fecha_fin", valor_anterior: null, valor_nuevo: "2026-12-31" });
  });
});
