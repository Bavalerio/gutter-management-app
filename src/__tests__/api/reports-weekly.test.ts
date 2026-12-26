// @vitest-environment node
/**
 * Route-level test for GET /api/reports/weekly: checks the numbers that go into
 * the JSON response and the stored `reportes_semanales` row. The DB is a small
 * in-memory fake (real Drizzle schema objects as table keys); email is mocked.
 * Excel generation runs for real but its layout is not asserted.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// The route derives week dates with local-time Date + toISOString; pin the
// business timezone so fixed fixture dates are stable on any machine.
process.env.TZ = "America/Costa_Rica";

const { state, fakeDb, mockFetchAdelantos } = vi.hoisted(() => {
  const state = {
    rows: new Map<unknown, unknown[]>(),
    upserts: [] as Array<{ table: unknown; values: Record<string, unknown>; set: Record<string, unknown> }>,
    mails: [] as unknown[],
    mailError: null as Error | null,
  };
  const query = (table: unknown) => {
    const q = {
      where: () => q,
      orderBy: () => q,
      then: (ok: (v: unknown[]) => unknown, err?: (e: unknown) => unknown) =>
        Promise.resolve(state.rows.get(table) ?? []).then(ok, err),
    };
    return q;
  };
  const fakeDb = {
    select: () => ({ from: (table: unknown) => query(table) }),
    insert: (table: unknown) => ({
      values: (values: Record<string, unknown>) => ({
        onConflictDoUpdate: async ({ set }: { set: Record<string, unknown> }) => {
          state.upserts.push({ table, values, set });
        },
      }),
    }),
  };
  return { state, fakeDb, mockFetchAdelantos: vi.fn() };
});

vi.mock("@/db", async () => ({ db: fakeDb, schema: await vi.importActual("@/db/schema") }));
vi.mock("@/modules/personal", () => ({ fetchAdelantosSemana: mockFetchAdelantos }));
vi.mock("nodemailer", () => ({
  default: { createTransport: () => ({ sendMail: async (m: unknown) => { if (state.mailError) throw state.mailError; state.mails.push(m); } }) },
}));

import * as schema from "@/db/schema";
import { GET } from "@/app/api/reports/weekly/route";

const WEEK = "2026-12-21"; // Monday
const DAYS = ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26"];
const SECRET = "test-cron-secret";

function empleado(id: string, moneda: "CRC" | "USD", salario: number) {
  return { id, nombre: `Emp ${id}`, puesto: "Instalador", salario: String(salario), moneda, pais: moneda === "USD" ? "PA" : "CR", activo: true };
}
function semanaCompleta(personalId: string) {
  return DAYS.map(fecha => ({ personal_id: personalId, fecha, valor: "1", presente: true }));
}
function venta(n: number, moneda: "CRC" | "USD", total: number) {
  return { numero_factura: `F-${n}`, fecha: "2026-12-22", cliente_nombre: null, cliente_tel: null, pais: moneda === "USD" ? "PA" : "CR", moneda, total: String(total) };
}
function adelanto(personalId: string, monto: number, moneda: "CRC" | "USD") {
  return { id: `ad-${personalId}-${monto}`, personal_id: personalId, monto, moneda, pais: moneda === "USD" ? "PA" : "CR", fecha: "2026-12-23", nota: null, created_by: null, created_at: "", finanzas_id: null };
}

function seed(data: { ventas?: unknown[]; personal?: unknown[]; asistencia?: unknown[]; adelantos?: unknown[] }) {
  state.rows.set(schema.ventas, data.ventas ?? []);
  state.rows.set(schema.personal, data.personal ?? []);
  state.rows.set(schema.asistencia, data.asistencia ?? []);
  mockFetchAdelantos.mockResolvedValue(data.adelantos ?? []);
}

async function runReport() {
  const res = await GET(new NextRequest(`http://localhost/api/reports/weekly?week=${WEEK}`, {
    headers: { authorization: `Bearer ${SECRET}` },
  }));
  const json = await res.json();
  const stored = state.upserts.find(u => u.table === schema.reportesSemanales);
  return { res, json, stored };
}

type Detalle = {
  empleados: Array<{ id: string; bruto: number; adelantos: number; pagado: number }>;
  totales_planilla: Record<string, { total: number; adelantos: number; adelantosOtraMoneda: number; neto: number }>;
};

describe("GET /api/reports/weekly", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", SECRET);
    vi.stubEnv("GMAIL_FROM", "sender@example.com");
    vi.stubEnv("GMAIL_APP_PASSWORD", "app-password");
    vi.stubEnv("REPORT_RECIPIENTS", "a@example.com, b@example.com");
    state.rows.clear();
    state.upserts.length = 0;
    state.mails.length = 0;
    state.mailError = null;
    mockFetchAdelantos.mockReset();
  });

  it("returns 401 without the cron secret", async () => {
    const res = await GET(new NextRequest(`http://localhost/api/reports/weekly?week=${WEEK}`));
    expect(res.status).toBe(401);
    expect(state.upserts).toHaveLength(0);
  });

  it("uses only environment mail settings and splits recipients", async () => {
    seed({ ventas: [], personal: [], asistencia: [], adelantos: [] });
    await runReport();
    expect(state.mails[0]).toMatchObject({
      from: "Reportes Control Industrial <sender@example.com>",
      to: ["a@example.com", "b@example.com"],
    });
  });

  it("returns a JSON error (502) when the email cannot be sent, instead of an empty 500", async () => {
    seed({ ventas: [], personal: [], asistencia: [], adelantos: [] });
    state.mailError = new Error("Invalid login: 535 Username and Password not accepted");
    const res = await GET(new NextRequest(`http://localhost/api/reports/weekly?week=${WEEK}`, { headers: { authorization: `Bearer ${SECRET}` } }));
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ ok: false, stage: "email", error: expect.stringContaining("Invalid login") });
  });

  it.each(["GMAIL_FROM", "GMAIL_APP_PASSWORD", "REPORT_RECIPIENTS"])("fails fast naming %s when it is not configured", async name => {
    vi.stubEnv(name, "");
    const res = await GET(new NextRequest(`http://localhost/api/reports/weekly?week=${WEEK}`, { headers: { authorization: `Bearer ${SECRET}` } }));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toContain(name);
    expect(state.mails).toHaveLength(0);
    expect(state.upserts).toHaveLength(0);
  });

  it("rejects every request when CRON_SECRET is not configured (fails closed)", async () => {
    vi.stubEnv("CRON_SECRET", "");
    seed({ ventas: [], personal: [], asistencia: [], adelantos: [] });
    const res = await GET(new NextRequest(`http://localhost/api/reports/weekly?week=${WEEK}`));
    expect(res.status).toBe(401);
    const withBearer = await GET(new NextRequest(`http://localhost/api/reports/weekly?week=${WEEK}`, { headers: { authorization: "Bearer " } }));
    expect(withBearer.status).toBe(401);
    expect(state.mails).toHaveLength(0);
    expect(state.upserts).toHaveLength(0);
  });

  it("rejects a malformed week parameter with 400 instead of crashing", async () => {
    seed({ ventas: [], personal: [], asistencia: [], adelantos: [] });
    for (const week of ["garbage", "2026-13-45", "21/12/2026", ""]) {
      const res = await GET(new NextRequest(`http://localhost/api/reports/weekly?week=${encodeURIComponent(week)}`, { headers: { authorization: `Bearer ${SECRET}` } }));
      expect(res.status, week).toBe(week === "" ? 200 : 400);
    }
  });

  it("with no ?week the cron run (Monday 08:00 in Costa Rica) reports the week that just ended", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-28T14:00:00Z"));
      seed({ ventas: [], personal: [], asistencia: [], adelantos: [] });
      const res = await GET(new NextRequest("http://localhost/api/reports/weekly", { headers: { authorization: `Bearer ${SECRET}` } }));
      expect(res.status).toBe(200);
      expect(mockFetchAdelantos).toHaveBeenCalledWith(undefined, "2026-12-21", "2026-12-26");
    } finally {
      vi.useRealTimers();
    }
  });

  it("emails the report as HTML tables with no attachment", async () => {
    seed({ ventas: [venta(1, "CRC", 250_000)], personal: [empleado("a", "CRC", 300_000)], asistencia: semanaCompleta("a"), adelantos: [] });
    await runReport();
    const mail = state.mails[0] as { html: string; attachments?: unknown };
    expect(mail.attachments).toBeUndefined();
    expect(mail.html.match(/<table/g)).toHaveLength(3);
    expect(mail.html).toContain("F-1");
  });

  it("full week + advance: net + advances = payroll cost; balance uses the cost", async () => {
    seed({
      ventas: [venta(1, "CRC", 1_000_000)],
      personal: [empleado("a", "CRC", 300_000)],
      asistencia: semanaCompleta("a"),
      adelantos: [adelanto("a", 100_000, "CRC")],
    });

    const { res, json, stored } = await runReport();

    expect(res.status).toBe(200);
    expect(mockFetchAdelantos).toHaveBeenCalledWith(undefined, WEEK, "2026-12-26");
    expect(json).toMatchObject({
      salarios_netos_crc: 200_000,
      adelantos_crc: 100_000,
      salarios_crc: 300_000,       // cost = 200,000 + 100,000 (advance not lost)
      balance_crc: 700_000,        // 1,000,000 − 300,000
      salarios_usd: 0,
      balance_usd: 0,
    });

    expect(stored).toBeDefined();
    expect(stored!.values).toMatchObject({ week_start: WEEK, total_salarios_crc: "300000", total_salarios_usd: "0" });
    expect(stored!.set).toMatchObject({ total_salarios_crc: "300000" }); // re-run (upsert) path stores the same
    const detalle = stored!.values.detalle as Detalle;
    expect(detalle.empleados).toEqual([expect.objectContaining({ id: "a", bruto: 300_000, adelantos: 100_000, pagado: 200_000 })]);
    expect(detalle.totales_planilla.CRC).toMatchObject({ neto: 200_000, adelantos: 100_000, total: 300_000 });
    expect(state.mails).toHaveLength(1);
  });

  it("cross-currency stray advance: included in CRC cost and balance, not subtracted from USD", async () => {
    // "b" is now paid in USD but has a ₡50,000 advance recorded before the switch.
    seed({
      ventas: [venta(1, "CRC", 500_000), venta(2, "USD", 1_000)],
      personal: [empleado("a", "CRC", 300_000), empleado("b", "USD", 600)],
      asistencia: [...semanaCompleta("a"), ...semanaCompleta("b")],
      adelantos: [adelanto("a", 200_000, "CRC"), adelanto("b", 50_000, "CRC")],
    });

    const { res, json, stored } = await runReport();

    expect(res.status).toBe(200);
    expect(json).toMatchObject({
      salarios_netos_crc: 100_000,   // only a's own advance reduces what CRC employees are owed
      adelantos_crc: 250_000,        // 200,000 + stray 50,000
      salarios_crc: 350_000,         // 100,000 + 250,000: the stray advance is in the cost
      balance_crc: 150_000,          // 500,000 − 350,000
      salarios_netos_usd: 600,       // ₡ advance never subtracted from dollars
      adelantos_usd: 0,
      salarios_usd: 600,
      balance_usd: 400,
    });

    expect(stored!.values).toMatchObject({ total_salarios_crc: "350000", total_salarios_usd: "600" });
    const detalle = stored!.values.detalle as Detalle;
    expect(detalle.empleados.find(e => e.id === "b")).toMatchObject({ bruto: 600, adelantos: 0, pagado: 600 });
    expect(detalle.totales_planilla.CRC).toMatchObject({ adelantos: 250_000, adelantosOtraMoneda: 50_000, total: 350_000 });
  });

  it("stray advance with no CRC employee at all still reaches the CRC cost", async () => {
    seed({
      personal: [empleado("b", "USD", 600)],
      asistencia: semanaCompleta("b"),
      adelantos: [adelanto("b", 50_000, "CRC")],
    });

    const { json, stored } = await runReport();

    expect(json).toMatchObject({ salarios_crc: 50_000, adelantos_crc: 50_000, salarios_netos_crc: 0, balance_crc: -50_000, salarios_usd: 600 });
    expect(stored!.values).toMatchObject({ total_salarios_crc: "50000" });
  });
});
