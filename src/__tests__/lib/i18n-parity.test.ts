import { describe, it, expect } from "vitest";
import es from "../../../messages/es.json";
import en from "../../../messages/en.json";

function flatten(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? flatten(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("i18n message parity", () => {
  it("es.json and en.json define the same keys", () => {
    const esKeys = new Set(flatten(es));
    const enKeys = new Set(flatten(en));
    expect([...esKeys].filter(k => !enKeys.has(k))).toEqual([]);
    expect([...enKeys].filter(k => !esKeys.has(k))).toEqual([]);
  });
});
