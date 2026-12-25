// @vitest-environment node
/**
 * Contract of GET /api/dashboard: the dashboard client reads every inventory category
 * from this JSON, so dropping or renaming one in the SQL must fail here.
 * The shape test runs against the real local Postgres (skipped elsewhere).
 */
import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import { isLocalDatabase, closeDb } from "@/__tests__/helpers/db";
import type { InventorySummary } from "@/modules/inventory/types";

const { requireAuth } = vi.hoisted(() => ({ requireAuth: vi.fn() }));
vi.mock("@/lib/require-auth", () => ({ requireAuth }));

import { GET } from "@/app/api/dashboard/route";

// `satisfies` makes the compiler fail if a category is added to or removed from the type.
const INVENTORY_KEYS = {
  laminas: true, tornillos: true, duretanes: true, herramientas: true, canoas: true,
  bajantes: true, cumbreras: true, conos: true, otros_materiales: true,
} satisfies Record<keyof InventorySummary, true>;

describe("GET /api/dashboard", () => {
  beforeEach(() => vi.clearAllMocks());

  it("is admin-only", async () => {
    requireAuth.mockResolvedValue(null);
    expect((await GET()).status).toBe(401);
    requireAuth.mockResolvedValue({ id: "u", role: "member" });
    expect((await GET()).status).toBe(401);
  });

  describe.skipIf(!isLocalDatabase())("response shape (local Postgres)", () => {
    afterAll(closeDb);

    it("returns every inventory category with its totals, plus finance, sales count and alerts", async () => {
      requireAuth.mockResolvedValue({ id: "u", role: "admin" });
      const body = await (await GET()).json();

      expect(Object.keys(body.inventory).sort()).toEqual(Object.keys(INVENTORY_KEYS).sort());
      for (const [key, value] of Object.entries(body.inventory) as [string, Record<string, unknown>][]) {
        expect(typeof value.total, `${key}.total`).toBe("number");
        expect(typeof (key === "herramientas" ? value.damaged : value.low_stock), key).toBe("number");
      }
      expect(Object.keys(body.finance).sort()).toEqual(
        ["balance_cr_crc", "balance_pa_usd", "egresos_cr", "egresos_pa", "ingresos_cr", "ingresos_pa"],
      );
      expect(typeof body.recent_sales_count).toBe("number");
      expect(Array.isArray(body.low_stock_alerts)).toBe(true);
    });
  });
});
