// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { requireAuth, updateContrato } = vi.hoisted(() => ({ requireAuth: vi.fn(), updateContrato: vi.fn() }));
vi.mock("@/lib/require-auth", () => ({ requireAuth }));
vi.mock("@/modules/contratos", () => ({ updateContrato, updateContratoEstado: vi.fn() }));

import { AppError } from "@/lib/errors";
import { PUT } from "@/app/api/contratos/[id]/route";

const valid = {
  cliente_nombre: "Juan", descripcion: "Techo", monto: 1000, moneda: "CRC", pais: "CR",
};
const call = (body: unknown) =>
  PUT(
    new NextRequest("http://localhost/api/contratos/c1", { method: "PUT", body: JSON.stringify(body) }),
    { params: Promise.resolve({ id: "c1" }) },
  );

describe("PUT /api/contratos/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAuth.mockResolvedValue({ id: "u1", role: "member" });
  });

  it("requires authentication", async () => {
    requireAuth.mockResolvedValue(null);
    expect((await call(valid)).status).toBe(401);
    expect(updateContrato).not.toHaveBeenCalled();
  });

  it("rejects incomplete data", async () => {
    expect((await call({ ...valid, descripcion: " " })).status).toBe(400);
    expect((await call({ ...valid, monto: 0 })).status).toBe(400);
    expect(updateContrato).not.toHaveBeenCalled();
  });

  it("updates a draft contract", async () => {
    updateContrato.mockResolvedValue({ id: "c1", ...valid });
    const res = await call(valid);
    expect(res.status).toBe(200);
    expect(updateContrato).toHaveBeenCalledWith("c1", valid, "u1");
  });

  it("returns 409 when the contract is no longer a draft", async () => {
    updateContrato.mockRejectedValue(new AppError("CONTRACT_NOT_DRAFT"));
    expect((await call(valid)).status).toBe(409);
  });

  it("returns 404 when the contract does not exist", async () => {
    updateContrato.mockRejectedValue(new AppError("CONTRACT_NOT_FOUND"));
    expect((await call(valid)).status).toBe(404);
  });
});
