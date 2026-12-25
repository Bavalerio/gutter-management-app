// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { requireAuth, updateContratoEstado } = vi.hoisted(() => ({ requireAuth: vi.fn(), updateContratoEstado: vi.fn() }));
vi.mock("@/lib/require-auth", () => ({ requireAuth }));
vi.mock("@/modules/contratos", () => ({ updateContrato: vi.fn(), updateContratoEstado }));

import { AppError } from "@/lib/errors";
import { PATCH } from "@/app/api/contratos/[id]/route";

const call = (estado: string) =>
  PATCH(new NextRequest("http://localhost/api/contratos/c1", { method: "PATCH", body: JSON.stringify({ estado }) }), {
    params: Promise.resolve({ id: "c1" }),
  });

describe("PATCH /api/contratos/[id] (status)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("passes the admin flag from the session and answers 403 when the module refuses", async () => {
    requireAuth.mockResolvedValue({ id: "u2", role: "member" });
    updateContratoEstado.mockRejectedValue(new AppError("ADMIN_REQUIRED"));
    const res = await call("borrador");
    expect(updateContratoEstado).toHaveBeenCalledWith("c1", "borrador", "u2", false);
    expect(res.status).toBe(403);
  });

  it("passes isAdmin=true for administrators", async () => {
    requireAuth.mockResolvedValue({ id: "u1", role: "admin" });
    updateContratoEstado.mockResolvedValue(undefined);
    expect((await call("borrador")).status).toBe(200);
    expect(updateContratoEstado).toHaveBeenCalledWith("c1", "borrador", "u1", true);
  });

  it("still answers 404 for a missing contract", async () => {
    requireAuth.mockResolvedValue({ id: "u1", role: "admin" });
    updateContratoEstado.mockRejectedValue(new AppError("CONTRACT_NOT_FOUND"));
    expect((await call("firmado")).status).toBe(404);
  });
});
