import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { AdelantoNoEncontradoError, EmpleadoNoEncontradoError, MonedaNoCoincideError } from "@/modules/personal/adelantos-errors";

const { mockRequireAuth, mockFetch, mockCreate, mockUpdate, mockDelete } = vi.hoisted(() => ({
  mockRequireAuth: vi.fn(),
  mockFetch: vi.fn(),
  mockCreate: vi.fn(),
  mockUpdate: vi.fn(),
  mockDelete: vi.fn(),
}));

vi.mock("@/lib/require-auth", () => ({ requireAuth: mockRequireAuth }));
vi.mock("@/modules/personal", () => ({
  fetchAdelantosSemana: mockFetch,
  createAdelanto: mockCreate,
  updateAdelanto: mockUpdate,
  deleteAdelanto: mockDelete,
}));

import { GET, POST, PUT, DELETE } from "@/app/api/adelantos/route";

const URL_BASE = "http://localhost/api/adelantos";
const ID = "3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f";
const EMP = "9a8b7c6d-5e4f-4a3b-9c1d-0e1f2a3b4c5d";
const adminUser = { id: "u1", role: "admin" as const };
const memberUser = { id: "u2", role: "member" as const };

const adelanto = {
  id: ID, personal_id: EMP, monto: 50_000, moneda: "CRC", pais: "CR", fecha: "2026-12-21",
  nota: null, created_by: "u1", created_at: "2026-12-21T15:00:00.000Z", finanzas_id: "f1",
};

function makeRequest(method: string, body?: unknown, query = ""): NextRequest {
  return new NextRequest(`${URL_BASE}${query}`, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body !== undefined && { body: typeof body === "string" ? body : JSON.stringify(body) }),
  });
}

describe.each([
  ["GET", () => GET(makeRequest("GET", undefined, "?week_start=2026-12-21"))],
  ["POST", () => POST(makeRequest("POST", { personal_id: EMP, monto: 1 }))],
  ["PUT", () => PUT(makeRequest("PUT", { id: ID, data: { monto: 1 } }))],
  ["DELETE", () => DELETE(makeRequest("DELETE", { id: ID }))],
])("%s /api/adelantos auth", (_method, call) => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not authenticated", async () => {
    mockRequireAuth.mockResolvedValue(null);
    expect((await call()).status).toBe(401);
  });

  it("returns 403 when user is member", async () => {
    mockRequireAuth.mockResolvedValue(memberUser);
    expect((await call()).status).toBe(403);
    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockDelete).not.toHaveBeenCalled();
  });
});

describe("GET /api/adelantos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAuth.mockResolvedValue(adminUser);
  });

  it("returns advances for the week, defaulting week_end to Saturday", async () => {
    mockFetch.mockResolvedValue([adelanto]);
    const res = await GET(makeRequest("GET", undefined, "?week_start=2026-12-21"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ adelantos: [adelanto], week_start: "2026-12-21", week_end: "2026-12-26" });
    expect(mockFetch).toHaveBeenCalledWith(undefined, "2026-12-21", "2026-12-26");
  });

  it("filters by personal_id when provided", async () => {
    mockFetch.mockResolvedValue([]);
    await GET(makeRequest("GET", undefined, `?week_start=2026-12-21&week_end=2026-12-31&personal_id=${EMP}`));
    expect(mockFetch).toHaveBeenCalledWith([EMP], "2026-12-21", "2026-12-31");
  });

  it("returns 400 for invalid query params", async () => {
    const res = await GET(makeRequest("GET", undefined, "?week_start=nope"));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBeTypeOf("string");
    expect(json.details.fieldErrors.week_start).toBeDefined();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("returns 500 when the query throws", async () => {
    mockFetch.mockRejectedValue(new Error("DB down"));
    expect((await GET(makeRequest("GET", undefined, "?week_start=2026-12-21"))).status).toBe(500);
  });
});

describe("POST /api/adelantos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAuth.mockResolvedValue(adminUser);
  });

  it("creates the advance with created_by from the session and returns 201", async () => {
    mockCreate.mockResolvedValue(adelanto);
    const res = await POST(makeRequest("POST", { personal_id: EMP, monto: 50_000, fecha: "2026-12-21", created_by: "spoofed" }));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual(adelanto);
    expect(mockCreate).toHaveBeenCalledWith({ personal_id: EMP, monto: 50_000, fecha: "2026-12-21", created_by: "u1" });
  });

  it("returns 400 when monto <= 0", async () => {
    const res = await POST(makeRequest("POST", { personal_id: EMP, monto: 0 }));
    expect(res.status).toBe(400);
    expect((await res.json()).details.fieldErrors.monto).toBeDefined();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("returns 400 for malformed JSON", async () => {
    expect((await POST(makeRequest("POST", "{not json"))).status).toBe(400);
  });

  it("returns 404 when the employee does not exist", async () => {
    mockCreate.mockRejectedValue(new EmpleadoNoEncontradoError(EMP));
    const res = await POST(makeRequest("POST", { personal_id: EMP, monto: 1 }));
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("Empleado no encontrado");
  });

  it("returns 400 when moneda/pais does not match the employee's", async () => {
    mockCreate.mockRejectedValue(new MonedaNoCoincideError("moneda", "USD", "CRC"));
    const res = await POST(makeRequest("POST", { personal_id: EMP, monto: 1, moneda: "USD" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("debe coincidir");
  });

  it("returns 400 on other errors (same convention as /api/personal)", async () => {
    mockCreate.mockRejectedValue(new Error("boom"));
    expect((await POST(makeRequest("POST", { personal_id: EMP, monto: 1 }))).status).toBe(400);
  });
});

describe("PUT /api/adelantos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAuth.mockResolvedValue(adminUser);
  });

  it("updates and returns 200", async () => {
    mockUpdate.mockResolvedValue({ ...adelanto, monto: 40_000 });
    const res = await PUT(makeRequest("PUT", { id: ID, data: { monto: 40_000 } }));
    expect(res.status).toBe(200);
    expect((await res.json()).monto).toBe(40_000);
    expect(mockUpdate).toHaveBeenCalledWith(ID, { monto: 40_000 });
  });

  it("returns 400 for an empty or invalid update", async () => {
    expect((await PUT(makeRequest("PUT", { id: ID, data: {} }))).status).toBe(400);
    expect((await PUT(makeRequest("PUT", { id: ID, data: { personal_id: EMP } }))).status).toBe(400);
    expect((await PUT(makeRequest("PUT", { id: ID, data: { moneda: "USD" } }))).status).toBe(400);
    expect((await PUT(makeRequest("PUT", { id: ID, data: { monto: -5 } }))).status).toBe(400);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("returns 404 when the advance does not exist", async () => {
    mockUpdate.mockRejectedValue(new AdelantoNoEncontradoError(ID));
    const res = await PUT(makeRequest("PUT", { id: ID, data: { monto: 1 } }));
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("Adelanto no encontrado");
  });
});

describe("DELETE /api/adelantos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAuth.mockResolvedValue(adminUser);
  });

  it("deletes and returns { ok: true }", async () => {
    mockDelete.mockResolvedValue(true);
    const res = await DELETE(makeRequest("DELETE", { id: ID }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(mockDelete).toHaveBeenCalledWith(ID);
  });

  it("returns 404 when the advance does not exist", async () => {
    mockDelete.mockResolvedValue(false);
    expect((await DELETE(makeRequest("DELETE", { id: ID }))).status).toBe(404);
  });

  it("returns 400 for an invalid id", async () => {
    expect((await DELETE(makeRequest("DELETE", { id: "x" }))).status).toBe(400);
    expect(mockDelete).not.toHaveBeenCalled();
  });
});
