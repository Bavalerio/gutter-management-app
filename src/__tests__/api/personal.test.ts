import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockRequireAuth, mockCreateEmpleado, mockUpdateEmpleado, mockDeleteEmpleado } = vi.hoisted(() => ({
  mockRequireAuth: vi.fn(),
  mockCreateEmpleado: vi.fn(),
  mockUpdateEmpleado: vi.fn(),
  mockDeleteEmpleado: vi.fn(),
}));

vi.mock("@/lib/require-auth", () => ({ requireAuth: mockRequireAuth }));
vi.mock("@/modules/personal", () => ({
  createEmpleado: mockCreateEmpleado,
  updateEmpleado: mockUpdateEmpleado,
  deleteEmpleado: mockDeleteEmpleado,
}));

import { POST, PUT, DELETE } from "@/app/api/personal/route";

function makeRequest(method: string, body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/personal", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const adminUser = { id: "u1", role: "admin" as const };
const operarioUser = { id: "u2", role: "operario" as const };

describe("POST /api/personal", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not authenticated", async () => {
    mockRequireAuth.mockResolvedValue(null);
    const res = await POST(makeRequest("POST", { nombre: "Juan", puesto: "Obrero", salario: 400000 }));
    expect(res.status).toBe(401);
  });

  it("returns 403 when user is operario", async () => {
    mockRequireAuth.mockResolvedValue(operarioUser);
    const res = await POST(makeRequest("POST", { nombre: "Juan", puesto: "Obrero", salario: 400000 }));
    expect(res.status).toBe(403);
  });

  it("creates empleado and returns 201 for admin", async () => {
    mockRequireAuth.mockResolvedValue(adminUser);
    const empleado = { id: "e1", nombre: "Juan", puesto: "Obrero", salario: 400000, activo: true, created_by: "u1", created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    mockCreateEmpleado.mockResolvedValue(empleado);
    const res = await POST(makeRequest("POST", { nombre: "Juan", puesto: "Obrero", salario: 400000 }));
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.nombre).toBe("Juan");
  });
});

describe("PUT /api/personal", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not authenticated", async () => {
    mockRequireAuth.mockResolvedValue(null);
    const res = await PUT(makeRequest("PUT", { id: "e1", data: { nombre: "Pedro" } }));
    expect(res.status).toBe(401);
  });

  it("returns 403 when user is operario", async () => {
    mockRequireAuth.mockResolvedValue(operarioUser);
    const res = await PUT(makeRequest("PUT", { id: "e1", data: { nombre: "Pedro" } }));
    expect(res.status).toBe(403);
  });

  it("updates empleado and returns 200 for admin", async () => {
    mockRequireAuth.mockResolvedValue(adminUser);
    mockUpdateEmpleado.mockResolvedValue({ id: "e1", nombre: "Pedro" });
    const res = await PUT(makeRequest("PUT", { id: "e1", data: { nombre: "Pedro" } }));
    expect(res.status).toBe(200);
    expect(mockUpdateEmpleado).toHaveBeenCalledWith("e1", { nombre: "Pedro" });
  });
});

describe("DELETE /api/personal", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not authenticated", async () => {
    mockRequireAuth.mockResolvedValue(null);
    const res = await DELETE(makeRequest("DELETE", { id: "e1" }));
    expect(res.status).toBe(401);
  });

  it("returns 403 when user is operario", async () => {
    mockRequireAuth.mockResolvedValue(operarioUser);
    const res = await DELETE(makeRequest("DELETE", { id: "e1" }));
    expect(res.status).toBe(403);
  });

  it("soft-deletes empleado and returns 200 for admin", async () => {
    mockRequireAuth.mockResolvedValue(adminUser);
    mockDeleteEmpleado.mockResolvedValue(undefined);
    const res = await DELETE(makeRequest("DELETE", { id: "e1" }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ ok: true });
    expect(mockDeleteEmpleado).toHaveBeenCalledWith("e1");
  });
});
