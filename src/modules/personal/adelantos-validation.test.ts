import { describe, it, expect } from "vitest";
import {
  createAdelantoSchema,
  updateAdelantoSchema,
  deleteAdelantoSchema,
  adelantosQuerySchema,
} from "./adelantos-validation";

const UUID = "3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f";

describe("createAdelantoSchema", () => {
  it("accepts a minimal valid payload", () => {
    expect(createAdelantoSchema.parse({ personal_id: UUID, monto: 50_000 })).toEqual({ personal_id: UUID, monto: 50_000 });
  });

  it("accepts all optional fields", () => {
    const input = { personal_id: UUID, monto: 10.5, moneda: "USD", pais: "PA", fecha: "2026-12-21", nota: "x" };
    expect(createAdelantoSchema.parse(input)).toEqual(input);
  });

  it.each([0, -1, Number.POSITIVE_INFINITY, 10_000_000_000])("rejects monto %s", monto => {
    expect(createAdelantoSchema.safeParse({ personal_id: UUID, monto }).success).toBe(false);
  });

  it("rejects a numeric string monto (must be a JSON number)", () => {
    expect(createAdelantoSchema.safeParse({ personal_id: UUID, monto: "500" }).success).toBe(false);
  });

  it("rejects invalid personal_id, moneda, pais and fecha", () => {
    expect(createAdelantoSchema.safeParse({ personal_id: "abc", monto: 1 }).success).toBe(false);
    expect(createAdelantoSchema.safeParse({ personal_id: UUID, monto: 1, moneda: "EUR" }).success).toBe(false);
    expect(createAdelantoSchema.safeParse({ personal_id: UUID, monto: 1, pais: "US" }).success).toBe(false);
    expect(createAdelantoSchema.safeParse({ personal_id: UUID, monto: 1, fecha: "2026-02-30" }).success).toBe(false);
    expect(createAdelantoSchema.safeParse({ personal_id: UUID, monto: 1, fecha: "21/12/2026" }).success).toBe(false);
  });

  it("normalizes a blank nota to null", () => {
    expect(createAdelantoSchema.parse({ personal_id: UUID, monto: 1, nota: "   " }).nota).toBeNull();
  });

  it("strips client-supplied created_by (it always comes from the session)", () => {
    expect(createAdelantoSchema.parse({ personal_id: UUID, monto: 1, created_by: "evil" })).not.toHaveProperty("created_by");
  });
});

describe("updateAdelantoSchema", () => {
  it("accepts a partial update", () => {
    expect(updateAdelantoSchema.parse({ id: UUID, data: { monto: 5 } })).toEqual({ id: UUID, data: { monto: 5 } });
  });

  it("allows clearing nota with null", () => {
    expect(updateAdelantoSchema.parse({ id: UUID, data: { nota: null } }).data.nota).toBeNull();
  });

  it("rejects an empty data object", () => {
    expect(updateAdelantoSchema.safeParse({ id: UUID, data: {} }).success).toBe(false);
  });

  it("rejects attempts to change personal_id, moneda or pais (immutable; unknown keys are an error)", () => {
    expect(updateAdelantoSchema.safeParse({ id: UUID, data: { personal_id: UUID } }).success).toBe(false);
    expect(updateAdelantoSchema.safeParse({ id: UUID, data: { moneda: "USD" } }).success).toBe(false);
    expect(updateAdelantoSchema.safeParse({ id: UUID, data: { pais: "PA" } }).success).toBe(false);
  });

  it("rejects monto <= 0 and a bad id", () => {
    expect(updateAdelantoSchema.safeParse({ id: UUID, data: { monto: 0 } }).success).toBe(false);
    expect(updateAdelantoSchema.safeParse({ id: "x", data: { monto: 1 } }).success).toBe(false);
  });
});

describe("deleteAdelantoSchema", () => {
  it("requires a uuid id", () => {
    expect(deleteAdelantoSchema.safeParse({ id: UUID }).success).toBe(true);
    expect(deleteAdelantoSchema.safeParse({}).success).toBe(false);
  });
});

describe("adelantosQuerySchema", () => {
  it("defaults week_end to the Saturday after week_start", () => {
    expect(adelantosQuerySchema.parse({ week_start: "2026-12-21" })).toEqual({ week_start: "2026-12-21", week_end: "2026-12-26" });
  });

  it("accepts an explicit range and personal_id", () => {
    const q = { week_start: "2026-12-01", week_end: "2026-12-31", personal_id: UUID };
    expect(adelantosQuerySchema.parse(q)).toEqual(q);
  });

  it("rejects a missing week_start and an inverted range", () => {
    expect(adelantosQuerySchema.safeParse({}).success).toBe(false);
    expect(adelantosQuerySchema.safeParse({ week_start: "2026-12-26", week_end: "2026-12-21" }).success).toBe(false);
  });
});
