import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockRequireAuth, mockFetchContratos, mockCreateContrato } = vi.hoisted(() => ({
  mockRequireAuth: vi.fn(),
  mockFetchContratos: vi.fn(),
  mockCreateContrato: vi.fn(),
}));

vi.mock("@/lib/require-auth", () => ({ requireAuth: mockRequireAuth }));
vi.mock("@/modules/contratos", () => ({
  fetchContratos: mockFetchContratos,
  createContrato: mockCreateContrato,
}));

import { GET, POST } from "@/app/api/contratos/route";

const adminUser = { id: "u1", role: "admin" as const };
const operarioUser = { id: "u2", role: "operario" as const };

function makePostRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/contratos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("GET /api/contratos", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not authenticated", async () => {
    mockRequireAuth.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it("returns list of contratos for authenticated user", async () => {
    mockRequireAuth.mockResolvedValue(operarioUser);
    mockFetchContratos.mockResolvedValue([{ id: "c1", numero: "C-2025-001" }]);
    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toHaveLength(1);
    expect(json[0].numero).toBe("C-2025-001");
  });
});

describe("POST /api/contratos", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not authenticated", async () => {
    mockRequireAuth.mockResolvedValue(null);
    const res = await POST(makePostRequest({ cliente_nombre: "Juan", descripcion: "Trabajo", monto: 1000, moneda: "CRC", pais: "CR" }));
    expect(res.status).toBe(401);
  });

  it("returns 400 when cliente_nombre is missing", async () => {
    mockRequireAuth.mockResolvedValue(adminUser);
    const res = await POST(makePostRequest({ cliente_nombre: "", descripcion: "Trabajo", monto: 1000, moneda: "CRC", pais: "CR" }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json).toHaveProperty("error");
  });

  it("returns 400 when descripcion is missing", async () => {
    mockRequireAuth.mockResolvedValue(adminUser);
    const res = await POST(makePostRequest({ cliente_nombre: "Juan", descripcion: "", monto: 1000, moneda: "CRC", pais: "CR" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when monto is missing", async () => {
    mockRequireAuth.mockResolvedValue(adminUser);
    const res = await POST(makePostRequest({ cliente_nombre: "Juan", descripcion: "Trabajo", moneda: "CRC", pais: "CR" }));
    expect(res.status).toBe(400);
  });

  it("creates contrato and returns 201 for valid data", async () => {
    mockRequireAuth.mockResolvedValue(adminUser);
    const contrato = { id: "c1", numero: "C-2025-001", cliente_nombre: "Juan", descripcion: "Trabajo", monto: 1000, moneda: "CRC", pais: "CR", estado: "borrador", created_at: new Date().toISOString() };
    mockCreateContrato.mockResolvedValue(contrato);

    const res = await POST(makePostRequest({ cliente_nombre: "Juan", descripcion: "Trabajo", monto: 1000, moneda: "CRC", pais: "CR" }));
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.numero).toBe("C-2025-001");
    expect(mockCreateContrato).toHaveBeenCalledWith(expect.objectContaining({
      cliente_nombre: "Juan",
      descripcion: "Trabajo",
      monto: 1000,
      created_by: "u1",
    }));
  });
});
