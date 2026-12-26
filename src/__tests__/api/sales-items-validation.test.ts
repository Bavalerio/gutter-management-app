// @vitest-environment node
/**
 * POST /api/sales/{id}/items must answer 400 INVALID_AMOUNT for bad numbers, never 500.
 * The real module is used (no mocks): validation runs before any database access, so these
 * need no database, and any call that reached one would fail the test with a connection error.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import type { DbExecutor } from "@/db/executor";

const { requireAuth } = vi.hoisted(() => ({ requireAuth: vi.fn() }));
vi.mock("@/lib/require-auth", () => ({ requireAuth }));

import { POST } from "@/app/api/sales/[id]/items/route";
import { addVentaItem } from "@/modules/sales/queries";

const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/sales/v1/items", { method: "POST", body: JSON.stringify(body) }),
    { params: Promise.resolve({ id: "00000000-0000-0000-0000-000000000001" }) },
  );

const valid = { item_type: "servicio", descripcion: "Instalación", cantidad: 1, precio_unitario: 1000 };

describe("POST /api/sales/[id]/items validates amounts", () => {
  beforeEach(() => requireAuth.mockResolvedValue({ id: "u1", role: "member" }));

  it.each([
    ["negative price", { precio_unitario: -1 }],
    ["negative quantity", { cantidad: -3 }],
    ["zero quantity", { cantidad: 0 }],
    ["quantity as text", { cantidad: "2" }],
    ["price as text", { precio_unitario: "abc" }],
    ["missing price", { precio_unitario: undefined }],
    ["NaN price", { precio_unitario: null }],
    ["above the column limit", { precio_unitario: 1e12 }],
  ])("%s answers 400 INVALID_AMOUNT", async (_name, patch) => {
    const res = await post({ ...valid, ...patch });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: "INVALID_AMOUNT" });
  });
});

describe("addVentaItem", () => {
  const unreachable = { transaction: () => { throw new Error("database reached before validating"); } } as unknown as DbExecutor;

  it.each([
    { cantidad: -1, precio_unitario: 10 },
    { cantidad: 0, precio_unitario: 10 },
    { cantidad: 1, precio_unitario: -0.01 },
    { cantidad: Number.NaN, precio_unitario: 10 },
    { cantidad: 1, precio_unitario: Number.POSITIVE_INFINITY },
  ])("rejects %j before touching the database", async amounts => {
    await expect(addVentaItem("v", { item_type: "servicio", descripcion: "x", ...amounts }, "u", unreachable))
      .rejects.toMatchObject({ code: "INVALID_AMOUNT" });
  });
});
