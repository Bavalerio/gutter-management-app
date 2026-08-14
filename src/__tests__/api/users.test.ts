import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mockRequireAuth, mockOrder, mockUpsertSb, mockUpdateUserMetadata } = vi.hoisted(() => {
  const mockOrder = vi.fn();
  const mockUpsertSb = vi.fn(() => Promise.resolve({ error: null }));
  const mockSingle = vi.fn();
  const mockEq = vi.fn(() => ({ single: mockSingle }));
  const mockSelect = vi.fn(() => ({ order: mockOrder, eq: mockEq }));
  const mockUpdate = vi.fn(() => ({ eq: vi.fn(() => Promise.resolve({ error: null })) }));
  const mockFrom = vi.fn(() => ({ select: mockSelect, update: mockUpdate, upsert: mockUpsertSb }));
  const mockRequireAuth = vi.fn();
  const mockUpdateUserMetadata = vi.fn(() => Promise.resolve());
  return { mockRequireAuth, mockOrder, mockUpsertSb, mockFrom, mockSingle, mockUpdateUserMetadata };
});

vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: vi.fn(() => Promise.resolve({
    users: { updateUserMetadata: mockUpdateUserMetadata },
  })),
}));

vi.mock("@/lib/require-auth", () => ({ requireAuth: mockRequireAuth }));
vi.mock("@/lib/supabase/server", () => ({
  getSupabaseAdminClient: () => ({
    from: vi.fn(() => ({
      select: vi.fn(() => ({ order: mockOrder, eq: vi.fn(() => ({ single: vi.fn() })) })),
      update: vi.fn(() => ({ eq: vi.fn(() => Promise.resolve({ error: null })) })),
      upsert: mockUpsertSb,
    })),
  }),
}));

import { GET, PATCH } from "@/app/api/auth/users/route";

const adminUser = { id: "u1", role: "admin" as const };
const memberUser = { id: "u2", role: "member" as const };

function makePatchRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/auth/users", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("GET /api/auth/users", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not authenticated", async () => {
    mockRequireAuth.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it("returns 403 when user is member", async () => {
    mockRequireAuth.mockResolvedValue(memberUser);
    const res = await GET();
    expect(res.status).toBe(403);
  });

  it("returns users list for admin", async () => {
    mockRequireAuth.mockResolvedValue(adminUser);
    const users = [{ id: "u1", full_name: "Admin", role: "admin", pais_default: "CR", created_at: "2025-01-01" }];
    mockOrder.mockResolvedValue({ data: users, error: null });
    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toHaveLength(1);
    expect(json[0].role).toBe("admin");
  });
});

describe("PATCH /api/auth/users", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not authenticated", async () => {
    mockRequireAuth.mockResolvedValue(null);
    const res = await PATCH(makePatchRequest({ userId: "u2", role: "member" }));
    expect(res.status).toBe(401);
  });

  it("returns 403 when user is member", async () => {
    mockRequireAuth.mockResolvedValue(memberUser);
    const res = await PATCH(makePatchRequest({ userId: "u3", role: "admin" }));
    expect(res.status).toBe(403);
  });

  it("returns 400 for invalid role", async () => {
    mockRequireAuth.mockResolvedValue(adminUser);
    const res = await PATCH(makePatchRequest({ userId: "u2", role: "superadmin" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when userId is missing", async () => {
    mockRequireAuth.mockResolvedValue(adminUser);
    const res = await PATCH(makePatchRequest({ role: "member" }));
    expect(res.status).toBe(400);
  });

  it("updates role and returns 200 for valid admin request", async () => {
    mockRequireAuth.mockResolvedValue(adminUser);
    const res = await PATCH(makePatchRequest({ userId: "u2", role: "admin" }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ ok: true });
  });
});
