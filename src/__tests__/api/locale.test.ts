import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/locale/route";

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/locale", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/locale", () => {
  it("returns 200 and sets cookie for valid locale 'es'", async () => {
    const res = await POST(makeRequest({ locale: "es" }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ ok: true });
    const cookie = res.cookies.get("locale");
    expect(cookie?.value).toBe("es");
  });

  it("returns 200 and sets cookie for valid locale 'en'", async () => {
    const res = await POST(makeRequest({ locale: "en" }));
    expect(res.status).toBe(200);
    const cookie = res.cookies.get("locale");
    expect(cookie?.value).toBe("en");
  });

  it("returns 400 for an unsupported locale", async () => {
    const res = await POST(makeRequest({ locale: "fr" }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json).toHaveProperty("error");
  });

  it("returns 400 for empty locale string", async () => {
    const res = await POST(makeRequest({ locale: "" }));
    expect(res.status).toBe(400);
  });

  it("sets the cookie path to /", async () => {
    const res = await POST(makeRequest({ locale: "en" }));
    const cookie = res.cookies.get("locale");
    expect(cookie?.path).toBe("/");
  });
});
