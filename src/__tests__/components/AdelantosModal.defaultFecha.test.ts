import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { defaultFecha } from "@/app/(dashboard)/personal/AdelantosModal";

// Regression test for a money-affecting UX bug: defaultFecha used to compute
// "today" with `new Date().toISOString().slice(0, 10)` (UTC), instead of the
// user's local calendar date. In a negative UTC-offset zone such as Costa
// Rica (UTC-6), that rolls the UTC date over to tomorrow starting at 6pm
// local time — which could default the advance to a date outside the
// displayed week and trip the week-membership validation for no real reason.
describe("defaultFecha (local calendar date, not UTC)", () => {
  const originalTZ = process.env.TZ;

  beforeEach(() => {
    process.env.TZ = "America/Costa_Rica"; // UTC-6, no DST
  });

  afterEach(() => {
    vi.useRealTimers();
    process.env.TZ = originalTZ;
  });

  it("uses the local date, not the UTC date, when they fall on different calendar days", () => {
    // 2026-12-21 20:00:00 local (Costa Rica, UTC-6) == 2026-12-22 02:00:00 UTC.
    // The UTC-based bug would report "2026-12-22" here.
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-22T02:00:00.000Z"));

    const result = defaultFecha("2026-12-15", "2026-12-21");
    expect(result).toBe("2026-12-21");
  });

  it("falls back to weekStart when the local 'today' is outside the displayed week", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-22T02:00:00.000Z")); // local 2026-12-21

    const result = defaultFecha("2026-11-01", "2026-11-07");
    expect(result).toBe("2026-11-01");
  });

  it("returns today unchanged when it falls inside the displayed week", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-22T15:00:00.000Z")); // local 2026-12-22, 09:00

    const result = defaultFecha("2026-12-21", "2026-12-26");
    expect(result).toBe("2026-12-22");
  });

  it("uses the employee's country calendar, not the browser's", () => {
    // 2026-12-26 05:30Z: already 26/12 in Panama (UTC-5), still 25/12 in Costa Rica (UTC-6).
    const now = new Date("2026-12-26T05:30:00.000Z");
    expect(defaultFecha("2026-12-21", "2026-12-26", "PA", now)).toBe("2026-12-26");
    expect(defaultFecha("2026-12-21", "2026-12-26", "CR", now)).toBe("2026-12-25");
  });

  it("gives the same answer whatever timezone the browser is in", () => {
    const now = new Date("2026-12-26T00:01:00.000Z"); // evening of 25/12 in Costa Rica
    for (const tz of ["UTC", "America/Costa_Rica", "Asia/Tokyo"]) {
      process.env.TZ = tz;
      expect(defaultFecha("2026-12-21", "2026-12-26", "CR", now), tz).toBe("2026-12-25");
    }
  });
});
