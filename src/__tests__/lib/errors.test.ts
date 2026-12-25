// @vitest-environment node
import { describe, it, expect, afterAll } from "vitest";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { isLocalDatabase, closeDb } from "@/__tests__/helpers/db";
import { apiError, errorResponse } from "@/lib/api-error";
import es from "../../../messages/es.json";
import en from "../../../messages/en.json";
import { AppError, ERROR_MESSAGES, errorInfo, formatErrorMessage } from "@/lib/errors";
import { translateApiError } from "@/lib/error-i18n";

describe("error codes", () => {
  it("every code has a translation in both languages", () => {
    const codes = Object.keys(ERROR_MESSAGES).sort();
    expect(Object.keys(es.errors).sort()).toEqual(codes);
    expect(Object.keys(en.errors).sort()).toEqual(codes);
  });

  it("each translation keeps the same placeholders as the Spanish default", () => {
    const placeholders = (s: string) => (s.match(/\{(\w+)\}/g) ?? []).sort();
    for (const [code, message] of Object.entries(ERROR_MESSAGES)) {
      expect(placeholders((en.errors as Record<string, string>)[code]), code).toEqual(placeholders(message));
    }
  });

  it("formats params into the Spanish default", () => {
    expect(formatErrorMessage("STOCK_INSUFFICIENT", { tipo: "lamina", id: "abc" })).toBe("Stock insuficiente para lamina ID: abc");
  });
});

describe("errorInfo", () => {
  it("keeps the code and params of an AppError", () => {
    const e = new AppError("STOCK_INSUFFICIENT", { tipo: "lamina", id: "1" });
    expect(errorInfo(e)).toMatchObject({ code: "STOCK_INSUFFICIENT", params: { tipo: "lamina", id: "1" } });
  });

  it("unwraps Postgres RAISE EXCEPTION messages from Drizzle's 'Failed query' wrapper", () => {
    const wrapped = Object.assign(new Error("Failed query: SELECT public.void_sale(...)"), {
      cause: { code: "P0001", message: "Factura no encontrada o ya fue anulada" },
    });
    expect(errorInfo(wrapped)).toMatchObject({ code: "ALREADY_VOIDED" });

    const stock = Object.assign(new Error("Failed query: SELECT ..."), {
      cause: { code: "P0001", message: "Stock insuficiente para lamina ID: 123" },
    });
    expect(errorInfo(stock)).toMatchObject({ code: "STOCK_INSUFFICIENT", params: { tipo: "lamina", id: "123" } });
  });

  it("passes unknown RAISE messages through and hides raw query failures", () => {
    const unknown = Object.assign(new Error("Failed query: x"), { cause: { code: "P0001", message: "Algo raro" } });
    expect(errorInfo(unknown)).toEqual({ message: "Algo raro" });

    const sqlFailure = Object.assign(new Error("Failed query: select secret from t params: 1"), { cause: { code: "23505", message: "duplicate key" } });
    const info = errorInfo(sqlFailure);
    expect(info.code).toBe("INTERNAL_ERROR");
    expect(info.message).not.toContain("secret");
  });

  it("keeps plain Error messages", () => {
    expect(errorInfo(new Error("boom"))).toEqual({ message: "boom" });
  });
});

describe("translateApiError", () => {
  const te = Object.assign((key: string, values?: Record<string, string | number>) => `T:${key}:${JSON.stringify(values ?? {})}`, {
    has: (key: string) => key === "STOCK_INSUFFICIENT",
  });

  it("uses the translation when the code is known", () => {
    expect(translateApiError(te, { error: "x", code: "STOCK_INSUFFICIENT", params: { tipo: "a", id: "b" } }, "fb"))
      .toBe('T:STOCK_INSUFFICIENT:{"tipo":"a","id":"b"}');
  });

  it("falls back to the server text, then to the default", () => {
    expect(translateApiError(te, { error: "Texto del servidor", code: "NOT_FOUND" }, "fb")).toBe("Texto del servidor");
    expect(translateApiError(te, {}, "fb")).toBe("fb");
    expect(translateApiError(te, null, "fb")).toBe("fb");
  });
});

describe("api responses", () => {
  it("apiError returns the Spanish default plus the machine-readable code", async () => {
    const res = apiError("ADMIN_REQUIRED", 403);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "Se requieren permisos de administrador", code: "ADMIN_REQUIRED" });
  });

  it("errorResponse answers 500 with a generic message for unclassified failures", async () => {
    const res = errorResponse(Object.assign(new Error("Failed query: select 1"), { cause: { code: "23505", message: "dup" } }), 400);
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ code: "INTERNAL_ERROR" });
  });
});

describe.skipIf(!isLocalDatabase())("real Postgres errors (local Postgres)", () => {
  afterAll(closeDb);

  it("classifies a RAISE EXCEPTION coming out of a SQL function through the real driver", async () => {
    let caught: unknown;
    try {
      await db.execute(sql`SELECT public.void_sale('00000000-0000-0000-0000-000000000000'::uuid, 'x'::text, 'm')`);
    } catch (e) {
      caught = e;
    }
    expect(errorInfo(caught)).toMatchObject({ code: "ALREADY_VOIDED" });
  });
});
