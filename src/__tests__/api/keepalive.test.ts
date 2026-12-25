// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/db", () => ({ db: { execute } }));

import { GET } from "@/app/api/health/keepalive/route";

const req = (auth?: string) =>
  new NextRequest("http://localhost/api/health/keepalive", { headers: auth ? { authorization: auth } : {} });

describe("GET /api/health/keepalive", () => {
  beforeEach(() => {
    execute.mockReset();
    execute.mockResolvedValue([{ "?column?": 1 }]);
    process.env.CRON_SECRET = "s3cret";
  });

  it("rejects requests without the cron secret", async () => {
    expect((await GET(req())).status).toBe(401);
    expect((await GET(req("Bearer wrong"))).status).toBe(401);
    expect(execute).not.toHaveBeenCalled();
  });

  it("rejects everything when CRON_SECRET is not configured", async () => {
    delete process.env.CRON_SECRET;
    expect((await GET(req("Bearer undefined"))).status).toBe(401);
  });

  it("queries the database and returns ok", async () => {
    const res = await GET(req("Bearer s3cret"));
    expect(res.status).toBe(200);
    expect((await res.json()).ok).toBe(true);
    expect(execute).toHaveBeenCalledOnce();
  });

  it("returns 503 when the database is unreachable", async () => {
    execute.mockRejectedValue(new Error("connection refused"));
    expect((await GET(req("Bearer s3cret"))).status).toBe(503);
  });
});
