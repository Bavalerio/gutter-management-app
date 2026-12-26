import { describe, it, expect, afterEach } from "vitest";
import {
  addDays, dateFromYmd, formatYmd, mondayOf, previousWeekRange, todayIn, toYmd, yearIn,
} from "@/lib/business-date";

const at = (iso: string) => new Date(iso);

describe("todayIn / yearIn with a fixed clock", () => {
  it("25/12 23:59 UTC is still 25/12 in both countries", () => {
    expect(todayIn("CR", at("2026-12-25T23:59:00Z"))).toBe("2026-12-25");
    expect(todayIn("PA", at("2026-12-25T23:59:00Z"))).toBe("2026-12-25");
  });

  it("26/12 00:01 UTC is still the evening of 25/12 in Costa Rica (the production bug)", () => {
    expect(todayIn("CR", at("2026-12-26T00:01:00Z"))).toBe("2026-12-25");
    expect(todayIn("PA", at("2026-12-26T00:01:00Z"))).toBe("2026-12-25");
  });

  it("31/12 after 6 p.m. in Costa Rica keeps the old year although UTC is already next year", () => {
    const instant = at("2027-01-01T00:30:00Z"); // 31/12 18:30 CR, 19:30 PA
    expect(todayIn("CR", instant)).toBe("2026-12-31");
    expect(yearIn("CR", instant)).toBe(2026);
    expect(yearIn("PA", instant)).toBe(2026);
    expect(instant.getUTCFullYear()).toBe(2027);
  });

  it("when Panama has already changed day but Costa Rica has not, each uses its own date", () => {
    const instant = at("2026-12-26T05:30:00Z"); // 00:30 on 26/12 in PA (UTC-5), 23:30 on 25/12 in CR (UTC-6)
    expect(todayIn("PA", instant)).toBe("2026-12-26");
    expect(todayIn("CR", instant)).toBe("2026-12-25");
  });

  it("Panama's new year arrives one hour before Costa Rica's", () => {
    const instant = at("2027-01-01T05:30:00Z"); // 00:30 on 01/01 in PA, 23:30 on 31/12 in CR
    expect(yearIn("PA", instant)).toBe(2027);
    expect(yearIn("CR", instant)).toBe(2026);
  });

  it("an unknown country falls back to the company home country (Costa Rica)", () => {
    expect(todayIn("XX", at("2026-12-26T05:30:00Z"))).toBe("2026-12-25");
  });
});

describe("date arithmetic works on strings, whatever the machine's timezone", () => {
  const originalTZ = process.env.TZ;
  afterEach(() => { process.env.TZ = originalTZ; });

  it.each(["UTC", "America/Costa_Rica", "Asia/Tokyo", "Pacific/Auckland"])("is stable in %s", tz => {
    process.env.TZ = tz;
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(mondayOf("2026-12-23")).toBe("2026-12-21"); // Wednesday
    expect(mondayOf("2026-12-27")).toBe("2026-12-21"); // Sunday belongs to the week that started on Monday 21
    expect(mondayOf("2026-12-21")).toBe("2026-12-21");
    expect(formatYmd("2026-12-25", "es-CR", { day: "2-digit", month: "2-digit", year: "numeric" })).toBe("25/12/2026");
  });

  it.each(["UTC", "America/Costa_Rica", "Asia/Tokyo", "Pacific/Auckland"])("toYmd/dateFromYmd round-trip in %s (toISOString would shift east of UTC)", tz => {
    process.env.TZ = tz;
    const monday = dateFromYmd("2026-12-21");
    expect(toYmd(monday)).toBe("2026-12-21");
    expect(toYmd(dateFromYmd("2027-01-01"))).toBe("2027-01-01");
  });
});

describe("previousWeekRange", () => {
  const originalTZ = process.env.TZ;
  afterEach(() => { process.env.TZ = originalTZ; });

  it("the Monday 08:00 (Costa Rica) cron reports the week that just ended", () => {
    const range = previousWeekRange(at("2026-12-28T14:00:00Z"));
    expect(range).toMatchObject({ start: "2026-12-21", end: "2026-12-26" });
    expect(range.label).toMatch(/2026$/);
  });

  it("on Sunday evening in Costa Rica it is still that week's Sunday, even though UTC is already Monday", () => {
    // Sun 27/12 20:00 CR = Mon 28/12 02:00 UTC
    expect(previousWeekRange(at("2026-12-28T02:00:00Z"))).toMatchObject({ start: "2026-12-14", end: "2026-12-19" });
  });

  it("does not depend on the timezone of the machine (it used to shift a day east of UTC)", () => {
    for (const tz of ["UTC", "America/Costa_Rica", "Asia/Tokyo", "Pacific/Auckland"]) {
      process.env.TZ = tz;
      expect(previousWeekRange(at("2026-12-28T14:00:00Z")), tz).toMatchObject({ start: "2026-12-21", end: "2026-12-26" });
      expect(previousWeekRange(at("2026-12-28T14:00:00Z"), "2026-12-21"), tz).toMatchObject({ start: "2026-12-21", end: "2026-12-26" });
    }
  });

  it("crosses a year boundary", () => {
    expect(previousWeekRange(at("2027-01-04T14:00:00Z"))).toMatchObject({ start: "2026-12-28", end: "2027-01-02" });
    expect(previousWeekRange(at("2027-01-04T14:00:00Z")).label).toMatch(/2027$/);
  });
});
