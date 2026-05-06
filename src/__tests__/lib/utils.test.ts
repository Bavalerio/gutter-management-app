import { describe, it, expect } from "vitest";
import { cn, formatCurrency, formatDate, paisLabel, estadoColor } from "@/lib/utils";

describe("cn", () => {
  it("merges class names", () => {
    expect(cn("foo", "bar")).toBe("foo bar");
  });

  it("deduplicates conflicting Tailwind classes", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
  });

  it("ignores falsy values", () => {
    expect(cn("foo", false, undefined, null, "bar")).toBe("foo bar");
  });

  it("handles conditional objects", () => {
    expect(cn({ "text-red-500": true, "text-green-500": false })).toBe("text-red-500");
  });
});

describe("formatCurrency", () => {
  it("formats CRC with colón symbol", () => {
    const result = formatCurrency(1500, "CRC");
    expect(result).toContain("₡");
    expect(result).toContain("1");
  });

  it("formats USD with dollar symbol", () => {
    const result = formatCurrency(99.5, "USD");
    expect(result).toContain("$");
    expect(result).toContain("99.50");
  });

  it("formats CRC without decimals", () => {
    const result = formatCurrency(1000, "CRC");
    expect(result).not.toMatch(/\.\d\d/);
  });

  it("formats USD with two decimals", () => {
    const result = formatCurrency(100, "USD");
    expect(result).toContain("100.00");
  });

  it("formats zero correctly for CRC", () => {
    const result = formatCurrency(0, "CRC");
    expect(result).toContain("₡");
    expect(result).toContain("0");
  });

  it("formats zero correctly for USD", () => {
    expect(formatCurrency(0, "USD")).toContain("0.00");
  });

  it("formats large CRC amounts with thousands separator", () => {
    const result = formatCurrency(1000000, "CRC");
    // es-CR uses non-breaking space or period as thousands separator
    expect(result).toMatch(/1[.\s ]000[.\s ]000|1000000/);
  });
});

describe("formatDate", () => {
  it("formats a date string in DD/MM/YYYY", () => {
    const result = formatDate("2025-01-15");
    // es-CR formats as DD/MM/YYYY
    expect(result).toMatch(/15\/01\/2025/);
  });

  it("accepts a Date object", () => {
    const d = new Date("2025-06-01T12:00:00");
    const result = formatDate(d);
    expect(result).toMatch(/01\/06\/2025/);
  });

  it("handles year boundaries correctly", () => {
    // Adding T12:00:00 prevents timezone shift
    const result = formatDate("2025-01-01");
    expect(result).toMatch(/01\/01\/2025/);
  });
});

describe("paisLabel", () => {
  it('returns "Costa Rica" for CR', () => {
    expect(paisLabel("CR")).toBe("Costa Rica");
  });

  it('returns "Panamá" for PA', () => {
    expect(paisLabel("PA")).toBe("Panamá");
  });
});

describe("estadoColor", () => {
  it('returns badge-success for "bueno"', () => {
    expect(estadoColor("bueno")).toBe("badge-success");
  });

  it('returns badge-warning for "regular"', () => {
    expect(estadoColor("regular")).toBe("badge-warning");
  });

  it("returns badge-danger for unknown status", () => {
    expect(estadoColor("malo")).toBe("badge-danger");
    expect(estadoColor("")).toBe("badge-danger");
    expect(estadoColor("roto")).toBe("badge-danger");
  });
});
