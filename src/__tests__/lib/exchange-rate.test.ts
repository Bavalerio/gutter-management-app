import { describe, it, expect } from "vitest";
import { crcToUsd, parseSellRate } from "@/lib/exchange-rate";

describe("crcToUsd", () => {
  it("converts colones to dollars rounded to cents", () => {
    expect(crcToUsd(4500, 510)).toBe(8.82);
    expect(crcToUsd(51000, 510)).toBe(100);
  });

  it("returns the amount unchanged when the rate is missing", () => {
    expect(crcToUsd(4500, 0)).toBe(4500);
    expect(crcToUsd(4500, NaN)).toBe(4500);
  });
});

describe("parseSellRate", () => {
  it("reads the sell rate from the Hacienda payload", () => {
    const payload = { venta: { fecha: "2026-12-25", valor: 451.81 }, compra: { fecha: "2026-12-25", valor: 444.6 } };
    expect(parseSellRate(payload)).toBe(451.81);
  });

  it("returns null for missing or invalid values", () => {
    expect(parseSellRate(null)).toBeNull();
    expect(parseSellRate({})).toBeNull();
    expect(parseSellRate({ venta: { valor: "451" } })).toBeNull();
    expect(parseSellRate({ venta: { valor: 0 } })).toBeNull();
  });
});
