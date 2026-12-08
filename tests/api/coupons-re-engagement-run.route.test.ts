//tests/api/coupons-re-engagement-run.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextResponse } from "next/server";

const mocks = vi.hoisted(() => {
  return {
    runReEngagementCoupons: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock("../../src/lib/couponAutomation", () => ({
  runReEngagementCoupons: mocks.runReEngagementCoupons,
}));

vi.mock("../../src/lib/auth", () => ({
  requireApiRole: mocks.requireApiRole,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

import {
  POST,
  resetReEngagementRateStore,
} from "../../src/app/api/coupons/re-engagement/run/route";

function makeReq(ip = "192.168.30.10") {
  return new Request("http://localhost:3000/api/coupons/re-engagement/run", {
    method: "POST",
    headers: {
      "x-forwarded-for": ip,
    },
  });
}

describe("API /api/coupons/re-engagement/run", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetReEngagementRateStore();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocca utenti non admin", async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: "Accesso negato" },
        { status: 403 }
      ),
    });

    const res = await POST(makeReq());
    expect(res.status).toBe(403);
  });

  it("esegue runReEngagementCoupons, revalida i path e restituisce 200", async () => {
    const summary = { processed: 12, assigned: 5 };
    mocks.runReEngagementCoupons.mockResolvedValueOnce(summary);

    const res = await POST(makeReq());
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ success: true, data: summary });
    expect(mocks.runReEngagementCoupons).toHaveBeenCalledWith(expect.any(Date));
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/coupons");
  });

  it("gestisce errori inattesi con 500 e applica rate limit (429)", async () => {
    mocks.runReEngagementCoupons.mockRejectedValueOnce(new Error("DB timeout"));
    const errRes = await POST(makeReq("10.10.10.1"));
    expect(errRes.status).toBe(500);
    expect(await errRes.json()).toEqual({
      success: false,
      error: "Errore durante l'assegnazione re-engagement",
    });

    mocks.runReEngagementCoupons.mockResolvedValue({ processed: 0, assigned: 0 });
    for (let i = 0; i < 10; i++) {
      const r = await POST(makeReq("10.10.10.2"));
      expect(r.status).toBe(200);
    }

    const blocked = await POST(makeReq("10.10.10.2"));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
  });
});