import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockAuth, mockFrom, mockSingle, mockUpsert } = vi.hoisted(() => {
  const mockSingle = vi.fn();
  const mockEq = vi.fn(() => ({ single: mockSingle }));
  const mockSelect = vi.fn(() => ({ eq: mockEq }));
  const mockUpsert = vi.fn(() => Promise.resolve({ error: null }));
  const mockFrom = vi.fn(() => ({ upsert: mockUpsert, select: mockSelect }));
  const mockAuth = vi.fn();
  return { mockAuth, mockFrom, mockSingle, mockUpsert };
});

vi.mock("@clerk/nextjs/server", () => ({ auth: mockAuth }));
vi.mock("@/lib/supabase/server", () => ({
  getSupabaseAdminClient: () => ({ from: mockFrom }),
}));

import { requireAuth, requireAdmin } from "@/lib/require-auth";

describe("requireAuth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: "user_abc" });
    mockSingle.mockResolvedValue({ data: { role: "operario" }, error: null });
  });

  it("returns null when no userId from Clerk", async () => {
    mockAuth.mockResolvedValue({ userId: null });
    const result = await requireAuth();
    expect(result).toBeNull();
  });

  it("returns AuthUser with role from profile", async () => {
    mockSingle.mockResolvedValue({ data: { role: "admin" }, error: null });
    const result = await requireAuth();
    expect(result).toEqual({ id: "user_abc", role: "admin" });
  });

  it("defaults to operario when profile has no role", async () => {
    mockSingle.mockResolvedValue({ data: null, error: null });
    const result = await requireAuth();
    expect(result).toEqual({ id: "user_abc", role: "operario" });
  });

  it("calls upsert to ensure profile exists", async () => {
    await requireAuth();
    expect(mockUpsert).toHaveBeenCalledWith(
      { id: "user_abc" },
      { onConflict: "id", ignoreDuplicates: true }
    );
  });
});

describe("requireAdmin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: "user_abc" });
  });

  it("returns null when user is not authenticated", async () => {
    mockAuth.mockResolvedValue({ userId: null });
    const result = await requireAdmin();
    expect(result).toBeNull();
  });

  it("returns null when user is operario", async () => {
    mockSingle.mockResolvedValue({ data: { role: "operario" }, error: null });
    const result = await requireAdmin();
    expect(result).toBeNull();
  });

  it("returns AuthUser when user is admin", async () => {
    mockSingle.mockResolvedValue({ data: { role: "admin" }, error: null });
    const result = await requireAdmin();
    expect(result).toEqual({ id: "user_abc", role: "admin" });
  });
});
