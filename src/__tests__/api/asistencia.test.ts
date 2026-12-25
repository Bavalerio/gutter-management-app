// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { requireAuth, fetchEmpleados, fetchWeekAttendance, upsertAsistencia } = vi.hoisted(() => ({
  requireAuth: vi.fn(), fetchEmpleados: vi.fn(), fetchWeekAttendance: vi.fn(), upsertAsistencia: vi.fn(),
}));
vi.mock("@/lib/require-auth", () => ({ requireAuth }));
vi.mock("@/modules/personal", () => ({ fetchEmpleados, fetchWeekAttendance, upsertAsistencia }));

import { GET, POST } from "@/app/api/asistencia/route";

const get = () => GET(new NextRequest("http://localhost/api/asistencia?week=2026-12-21"));
const post = () =>
  POST(new NextRequest("http://localhost/api/asistencia", {
    method: "POST",
    body: JSON.stringify({ personal_id: "p1", fecha: "2026-12-21", valor: 1 }),
  }));

describe("/api/asistencia is admin-only (it exposes salaries and edits payroll)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchEmpleados.mockResolvedValue([]);
    fetchWeekAttendance.mockResolvedValue([]);
    upsertAsistencia.mockResolvedValue({ ok: true });
  });

  it("returns 401 when not signed in", async () => {
    requireAuth.mockResolvedValue(null);
    expect((await get()).status).toBe(401);
    expect((await post()).status).toBe(401);
  });

  it("returns 403 to members and touches no data", async () => {
    requireAuth.mockResolvedValue({ id: "u2", role: "member" });
    expect((await get()).status).toBe(403);
    expect((await post()).status).toBe(403);
    expect(fetchEmpleados).not.toHaveBeenCalled();
    expect(upsertAsistencia).not.toHaveBeenCalled();
  });

  it("allows admins", async () => {
    requireAuth.mockResolvedValue({ id: "u1", role: "admin" });
    expect((await get()).status).toBe(200);
    expect((await post()).status).toBe(200);
    expect(upsertAsistencia).toHaveBeenCalledWith("p1", "2026-12-21", 1, "u1");
  });
});
