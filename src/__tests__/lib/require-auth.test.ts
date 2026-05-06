import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockAuth, mockFrom, mockSingle } = vi.hoisted(() => {
  const mockSingle = vi.fn();
  const mockEq    = vi.fn(() => ({ single: mockSingle }));
  const mockSelect = vi.fn(() => ({ eq: mockEq }));
  const mockFrom  = vi.fn(() => ({ select: mockSelect }));
  const mockAuth  = vi.fn();
  return { mockAuth, mockFrom, mockSingle };
});

vi.mock("@clerk/nextjs/server", () => ({ auth: mockAuth }));
vi.mock("@/lib/supabase/server", () => ({
  getSupabaseAdminClient: () => ({ from: mockFrom }),
}));

import { requireAuth, requireAdmin } from "@/lib/require-auth";

describe("requireAuth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: no Clerk publicMetadata role → falls through to Supabase
    mockAuth.mockResolvedValue({ userId: "user_abc", sessionClaims: { publicMetadata: {} } });
    mockSingle.mockResolvedValue({ data: { role: "operario" }, error: null });
  });

  it("returns null when no userId from Clerk", async () => {
    mockAuth.mockResolvedValue({ userId: null, sessionClaims: null });
    const result = await requireAuth();
    expect(result).toBeNull();
  });

  it("returns role from Clerk publicMetadata without DB call", async () => {
    mockAuth.mockResolvedValue({
      userId: "user_abc",
      sessionClaims: { publicMetadata: { role: "admin" } },
    });
    const result = await requireAuth();
    expect(result).toEqual({ id: "user_abc", role: "admin" });
    // Supabase should NOT have been called when Clerk metadata has the role
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("falls back to Supabase role when Clerk metadata has no role", async () => {
    mockSingle.mockResolvedValue({ data: { role: "admin" }, error: null });
    const result = await requireAuth();
    expect(result).toEqual({ id: "user_abc", role: "admin" });
  });

  it("defaults to operario when no role anywhere", async () => {
    mockSingle.mockResolvedValue({ data: null, error: null });
    const result = await requireAuth();
    expect(result).toEqual({ id: "user_abc", role: "operario" });
  });
});

describe("requireAdmin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: "user_abc", sessionClaims: { publicMetadata: {} } });
  });

  it("returns null when user is not authenticated", async () => {
    mockAuth.mockResolvedValue({ userId: null, sessionClaims: null });
    expect(await requireAdmin()).toBeNull();
  });

  it("returns null when user is operario", async () => {
    mockSingle.mockResolvedValue({ data: { role: "operario" }, error: null });
    expect(await requireAdmin()).toBeNull();
  });

  it("returns AuthUser when user is admin via Supabase fallback", async () => {
    mockSingle.mockResolvedValue({ data: { role: "admin" }, error: null });
    expect(await requireAdmin()).toEqual({ id: "user_abc", role: "admin" });
  });

  it("returns AuthUser when user is admin via Clerk metadata", async () => {
    mockAuth.mockResolvedValue({
      userId: "user_abc",
      sessionClaims: { publicMetadata: { role: "admin" } },
    });
    expect(await requireAdmin()).toEqual({ id: "user_abc", role: "admin" });
  });
});
