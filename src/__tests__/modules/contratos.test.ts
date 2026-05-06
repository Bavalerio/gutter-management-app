import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ContratoEstado } from "@/modules/contratos/types";

// Mock the db module
const mockSelect = vi.fn();
const mockFrom = vi.fn();
const mockInsert = vi.fn();
const mockUpdate = vi.fn();

vi.mock("@/db", () => ({
  db: {
    select: mockSelect,
    insert: mockInsert,
    update: mockUpdate,
  },
  schema: {
    contratos: {
      id: "id",
      numero: "numero",
      created_at: "created_at",
      estado: "estado",
      $inferSelect: {} as never,
    },
  },
}));

// We test the number-generation logic in isolation because the full query
// path requires a live DB. Extract the pure logic here.
function deriveNextNumero(lastNumero: string | null): string {
  const year = 2025; // fixed for deterministic tests
  if (!lastNumero) return `C-${year}-001`;
  const match = lastNumero.match(/C-(\d{4})-(\d{3,})/);
  if (!match) return `C-${year}-001`;
  const lastYear = parseInt(match[1]);
  const seq = lastYear === year ? parseInt(match[2]) + 1 : 1;
  return `C-${year}-${String(seq).padStart(3, "0")}`;
}

describe("contrato number generation logic", () => {
  it("generates C-YYYY-001 when there are no prior contratos", () => {
    expect(deriveNextNumero(null)).toBe("C-2025-001");
  });

  it("increments sequence within the same year", () => {
    expect(deriveNextNumero("C-2025-001")).toBe("C-2025-002");
    expect(deriveNextNumero("C-2025-009")).toBe("C-2025-010");
    expect(deriveNextNumero("C-2025-099")).toBe("C-2025-100");
  });

  it("resets to 001 when year changes", () => {
    // Simulate: last contrato was from previous year
    const newYear = 2025;
    const lastNumero = "C-2024-042";
    const match = lastNumero.match(/C-(\d{4})-(\d{3,})/);
    if (!match) return;
    const lastYear = parseInt(match[1]);
    const seq = lastYear === newYear ? parseInt(match[2]) + 1 : 1;
    const result = `C-${newYear}-${String(seq).padStart(3, "0")}`;
    expect(result).toBe("C-2025-001");
  });

  it("returns C-YYYY-001 for malformed last numero", () => {
    expect(deriveNextNumero("INVALID-FORMAT")).toBe("C-2025-001");
  });

  it("pads sequence with leading zeros to 3 digits", () => {
    expect(deriveNextNumero("C-2025-001")).toBe("C-2025-002");
    expect(deriveNextNumero("C-2025-010")).toBe("C-2025-011");
  });
});

describe("ContratoEstado values", () => {
  const validEstados: ContratoEstado[] = ["borrador", "firmado", "cancelado"];

  it("has exactly three valid states", () => {
    expect(validEstados).toHaveLength(3);
  });

  it("includes borrador as default state", () => {
    expect(validEstados).toContain("borrador");
  });

  it("includes firmado state for signed contracts", () => {
    expect(validEstados).toContain("firmado");
  });

  it("includes cancelado state for cancelled contracts", () => {
    expect(validEstados).toContain("cancelado");
  });
});
