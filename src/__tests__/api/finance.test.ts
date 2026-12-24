import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockRequireAuth, mockGetTransactions, mockRecordIncome, mockRecordExpense } = vi.hoisted(() => ({
  mockRequireAuth: vi.fn(),
  mockGetTransactions: vi.fn(),
  mockRecordIncome: vi.fn(),
  mockRecordExpense: vi.fn(),
}));

vi.mock("@/lib/require-auth", () => ({ requireAuth: mockRequireAuth }));
vi.mock("@/modules/finance", () => ({
  getTransactions: mockGetTransactions,
  recordIncome: mockRecordIncome,
  recordExpense: mockRecordExpense,
}));

import { GET, POST } from "@/app/api/finance/route";

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/finance", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("GET /api/finance", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not authenticated", async () => {
    mockRequireAuth.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it("returns 403 for members (finance data is admin-only, like the Finanzas page)", async () => {
    mockRequireAuth.mockResolvedValue({ id: "u2", role: "member" });
    const res = await GET();
    expect(res.status).toBe(403);
    expect(mockGetTransactions).not.toHaveBeenCalled();
  });

  it("returns 200 with transactions for admin", async () => {
    mockRequireAuth.mockResolvedValue({ id: "u1", role: "admin" });
    mockGetTransactions.mockResolvedValue([{ id: "t1", monto: 100 }]);
    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toHaveLength(1);
  });

  it("returns 500 when getTransactions throws", async () => {
    mockRequireAuth.mockResolvedValue({ id: "u1", role: "admin" });
    mockGetTransactions.mockRejectedValue(new Error("DB error"));
    const res = await GET();
    expect(res.status).toBe(500);
  });
});

describe("POST /api/finance", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not authenticated", async () => {
    mockRequireAuth.mockResolvedValue(null);
    const res = await POST(makeRequest({ tipo: "egreso", monto: 100, descripcion: "test", fecha: "2025-01-01", moneda: "CRC", pais: "CR" }));
    expect(res.status).toBe(401);
  });

  it("returns 403 when user is member", async () => {
    mockRequireAuth.mockResolvedValue({ id: "u1", role: "member" });
    const res = await POST(makeRequest({ tipo: "egreso", monto: 100, descripcion: "test", fecha: "2025-01-01", moneda: "CRC", pais: "CR" }));
    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error).toMatch(/administrador/i);
  });

  it("records egreso for admin and returns 201", async () => {
    mockRequireAuth.mockResolvedValue({ id: "u1", role: "admin" });
    mockRecordExpense.mockResolvedValue(undefined);
    const res = await POST(makeRequest({ tipo: "egreso", monto: 500, descripcion: "Combustible", fecha: "2025-01-01", moneda: "CRC", pais: "CR" }));
    expect(res.status).toBe(201);
    expect(mockRecordExpense).toHaveBeenCalledOnce();
  });

  it("records ingreso for admin and returns 201", async () => {
    mockRequireAuth.mockResolvedValue({ id: "u1", role: "admin" });
    mockRecordIncome.mockResolvedValue(undefined);
    const res = await POST(makeRequest({ tipo: "ingreso", monto: 1000, descripcion: "Pago cliente", fecha: "2025-01-01", moneda: "CRC", pais: "CR" }));
    expect(res.status).toBe(201);
    expect(mockRecordIncome).toHaveBeenCalledOnce();
  });

  it("returns 400 when module throws", async () => {
    mockRequireAuth.mockResolvedValue({ id: "u1", role: "admin" });
    mockRecordExpense.mockRejectedValue(new Error("constraint violation"));
    const res = await POST(makeRequest({ tipo: "egreso", monto: 0, descripcion: "x", fecha: "2025-01-01", moneda: "CRC", pais: "CR" }));
    expect(res.status).toBe(400);
  });
});
