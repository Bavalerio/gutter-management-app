import { describe, it, expect } from "vitest";
import { validateContratoInput } from "@/modules/contratos/validation";
import { validateTransactionInput } from "@/modules/finance/validation";
import { normalizeEmail } from "@/modules/clientes/validation";
import { getItemSchema } from "@/modules/inventory/schemas";

const contrato = { cliente_nombre: " Juan ", descripcion: "Techo", monto: 1000, moneda: "CRC", pais: "CR" };

describe("validateContratoInput", () => {
  it("accepts a valid contract and trims text", () => {
    expect(validateContratoInput({ ...contrato, fecha_inicio: "2026-01-01", fecha_fin: "2026-02-01" }))
      .toMatchObject({ cliente_nombre: "Juan", monto: 1000, fecha_inicio: "2026-01-01" });
  });

  it.each([
    ["negative amount", { monto: -5 }],
    ["zero amount", { monto: 0 }],
    ["string amount", { monto: "100" }],
    ["unknown currency", { moneda: "EUR" }],
    ["unknown country", { pais: "MX" }],
    ["unknown id type", { cliente_id_tipo: "licencia" }],
    ["end before start", { fecha_inicio: "2026-02-01", fecha_fin: "2026-01-01" }],
    ["bad date", { fecha_inicio: "01/02/2026" }],
    ["blank name", { cliente_nombre: "  " }],
  ])("rejects %s", (_name, patch) => {
    expect(() => validateContratoInput({ ...contrato, ...patch })).toThrow();
  });

  it("rejects a missing body", () => {
    expect(() => validateContratoInput(null)).toThrow();
  });
});

const tx = { tipo: "egreso", monto: 50, descripcion: "Gasolina", moneda: "CRC", pais: "CR" };

describe("validateTransactionInput", () => {
  it("accepts a valid entry", () => {
    expect(validateTransactionInput({ ...tx, categoria: " Combustible " })).toMatchObject({ tipo: "egreso", categoria: "Combustible" });
  });

  it.each([
    ["unknown type (used to be stored as an expense)", { tipo: "otro" }],
    ["negative amount", { monto: -1 }],
    ["zero amount", { monto: 0 }],
    ["NaN amount", { monto: Number.NaN }],
    ["blank description", { descripcion: " " }],
    ["unknown currency", { moneda: "XXX" }],
    ["unknown country", { pais: "ZZ" }],
  ])("rejects %s", (_name, patch) => {
    expect(() => validateTransactionInput({ ...tx, ...patch })).toThrow();
  });
});

describe("normalizeEmail", () => {
  it("treats empty as none and accepts normal addresses", () => {
    expect(normalizeEmail(undefined)).toBeUndefined();
    expect(normalizeEmail("")).toBeNull();
    expect(normalizeEmail(null)).toBeNull();
    expect(normalizeEmail(" a@b.co ")).toBe("a@b.co");
  });

  it.each(["not-an-email", "a@b", "@b.co", "a b@c.co", 5])("rejects %j", value => {
    expect(() => normalizeEmail(value)).toThrow();
  });
});

describe("inventory item schemas (shared by the form and the API)", () => {
  it("rejects negatives and missing required fields", () => {
    expect(getItemSchema("lamina").safeParse({ tipo_calibre: "26", ancho: 91, largo: 3, cantidad: -4 }).success).toBe(false);
    expect(getItemSchema("herramienta").safeParse({ estado: "bueno", cantidad: 1 }).success).toBe(false);
    expect(getItemSchema("cumbrera").safeParse({ calibre: "26", longitud: 3, cantidad: 1 }).success).toBe(false);
    expect(getItemSchema("duretane").safeParse({ tipo: "x", cantidad: 1, precio_unitario: -2 }).success).toBe(false);
  });

  it("accepts valid data", () => {
    expect(getItemSchema("lamina").safeParse({ tipo_calibre: "26", ancho: 91, largo: 3, cantidad: 4, precio_unitario: 1000 }).success).toBe(true);
  });
});

describe("inventory API entry points validate before touching the database", () => {
  it("createItem / updateItem reject invalid data", async () => {
    const { createItem, updateItem } = await import("@/modules/inventory");
    await expect(createItem("lamina", { tipo_calibre: "26", ancho: 91, largo: 3, cantidad: -1 })).rejects.toThrow(/inválidos/);
    await expect(createItem("herramienta", { estado: "bueno", cantidad: 1 })).rejects.toThrow(/inválidos/);
    await expect(updateItem("canoa", "00000000-0000-0000-0000-000000000000", { cantidad: 1 })).rejects.toThrow(/inválidos/);
    await expect(createItem("nope" as never, {})).rejects.toThrow(/inválidos/);
  });
});
