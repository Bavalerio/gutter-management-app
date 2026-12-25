// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { convertirProforma, anularVenta, requireAuth } = vi.hoisted(() => ({
  convertirProforma: vi.fn(),
  anularVenta: vi.fn(),
  requireAuth: vi.fn(),
}));

vi.mock("@/modules/sales", () => ({
  editSaleHeader: vi.fn(), editItemPrice: vi.fn(), cambiarEstado: vi.fn(),
  convertirProforma, anularVenta,
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth }));

import { PATCH } from "@/app/api/sales/[id]/route";

const call = (body: unknown) =>
  PATCH(
    new NextRequest("http://localhost/api/sales/v1", { method: "PATCH", body: JSON.stringify(body) }),
    { params: Promise.resolve({ id: "v1" }) },
  );

describe("PATCH /api/sales/[id] type=convert", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAuth.mockResolvedValue({ id: "u1", role: "member" });
  });

  it("requires authentication", async () => {
    requireAuth.mockResolvedValue(null);
    expect((await call({ type: "convert" })).status).toBe(401);
    expect(convertirProforma).not.toHaveBeenCalled();
  });

  it("converts the proforma and returns the new invoice number", async () => {
    convertirProforma.mockResolvedValue("F-2026-105");
    const res = await call({ type: "convert" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, numero_factura: "F-2026-105" });
    expect(convertirProforma).toHaveBeenCalledWith("v1", "u1");
  });

  it("surfaces conversion errors such as insufficient stock", async () => {
    convertirProforma.mockRejectedValue(new Error("Stock insuficiente para lamina ID: x"));
    const res = await call({ type: "convert" });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/Stock insuficiente/);
  });
});
