//tests/api/coupons-promo-broadcast.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextResponse } from "next/server";

const mocks = vi.hoisted(() => {
  return {
    broadcastPromoCoupon: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock("../../src/lib/couponAutomation", () => ({
  broadcastPromoCoupon: mocks.broadcastPromoCoupon,
}));

vi.mock("../../src/lib/auth", () => ({
  requireApiRole: mocks.requireApiRole,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

import {
  POST,
  resetPromoBroadcastRateStore,
} from "../../src/app/api/coupons/promo/broadcast/route";

function makeReq(body?: unknown, ip = "192.168.20.5") {
  return new Request("http://localhost:3000/api/coupons/promo/broadcast", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body:
      body !== undefined
        ? typeof body === "string"
          ? body
          : JSON.stringify(body)
        : undefined,
  });
}

describe("API /api/coupons/promo/broadcast", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetPromoBroadcastRateStore();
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

    const res = await POST(makeReq({ templateId: "tpl-1" }));
    expect(res.status).toBe(403);
  });

  it("rifiuta JSON non valido, array, templateId mancante o con path traversal (400)", async () => {
    expect((await POST(makeReq("{bad"))).status).toBe(400);
    expect((await POST(makeReq(["tpl-1"]))).status).toBe(400);
    expect((await POST(makeReq({}))).status).toBe(400);
    expect((await POST(makeReq({ templateId: "../secret" }))).status).toBe(400);
  });

  it("invia il coupon promo, revalida i path e restituisce 200 con riepilogo", async () => {
    const summary = { sentCount: 25, skippedCount: 2 };
    mocks.broadcastPromoCoupon.mockResolvedValueOnce(summary);

    const res = await POST(makeReq({ templateId: "  tpl-promo-1  " }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ success: true, data: summary });
    expect(mocks.broadcastPromoCoupon).toHaveBeenCalledWith(
      "tpl-promo-1",
      expect.any(Date)
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/coupons");
  });

  it("mappa 404 per template non trovato, 400 per tipo/stato non valido e 500 su errore generico", async () => {
    mocks.broadcastPromoCoupon.mockRejectedValueOnce(
      new Error("Template coupon non trovato")
    );
    const notFoundRes = await POST(makeReq({ templateId: "missing" }));
    expect(notFoundRes.status).toBe(404);

    mocks.broadcastPromoCoupon.mockRejectedValueOnce(
      new Error("Il template non è di tipo PROMO")
    );
    const badTypeRes = await POST(makeReq({ templateId: "tpl-reward" }));
    expect(badTypeRes.status).toBe(400);

    mocks.broadcastPromoCoupon.mockRejectedValueOnce(
      new Error("Il template non è attivo")
    );
    const inactiveRes = await POST(makeReq({ templateId: "tpl-inactive" }));
    expect(inactiveRes.status).toBe(400);

    mocks.broadcastPromoCoupon.mockRejectedValueOnce(new Error("DB timeout"));
    const errRes = await POST(makeReq({ templateId: "tpl-1" }));
    expect(errRes.status).toBe(500);
  });

  it("applica rate limit (429) dopo troppe richieste dallo stesso IP", async () => {
    mocks.broadcastPromoCoupon.mockResolvedValue({ sentCount: 1 });

    for (let i = 0; i < 10; i++) {
      const r = await POST(makeReq({ templateId: "tpl-1" }, "10.0.0.77"));
      expect(r.status).toBe(200);
    }

    const blocked = await POST(makeReq({ templateId: "tpl-1" }, "10.0.0.77"));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
  });
});