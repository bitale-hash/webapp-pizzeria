//tests/api/coupons-validate.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mocks = vi.hoisted(() => {
  return {
    getSessionUserId: vi.fn(),
    findFirstCoupon: vi.fn(),
  };
});

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    userCoupon: {
      findFirst: mocks.findFirstCoupon,
    },
  },
}));

vi.mock("../../src/lib/auth", () => ({
  getSessionUserId: mocks.getSessionUserId,
}));

import {
  POST,
  resetCouponValidateRateStore,
} from "../../src/app/api/coupons/validate/route";

function makeReq(body?: unknown, ip = "192.168.50.10") {
  return new Request("http://localhost:3000/api/coupons/validate", {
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

describe("API /api/coupons/validate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetCouponValidateRateStore();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getSessionUserId.mockResolvedValue("user-1");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("restituisce 401 se l'utente non è autenticato", async () => {
    mocks.getSessionUserId.mockResolvedValueOnce(null);
    const res = await POST(makeReq({ code: "PROMO10", orderSubtotal: 20 }));
    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("rifiuta JSON non valido, array, subtotal non valido o booleano (400)", async () => {
    expect((await POST(makeReq("{bad"))).status).toBe(400);
    expect((await POST(makeReq(["PROMO10"]))).status).toBe(400);
    expect(
      (await POST(makeReq({ code: "PROMO10", orderSubtotal: 0 }))).status
    ).toBe(400);
    expect(
      (await POST(makeReq({ code: "PROMO10", orderSubtotal: true }))).status
    ).toBe(400);
  });

  it("valida un coupon attivo e calcola effectiveDiscount senza superare orderSubtotal", async () => {
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    mocks.findFirstCoupon.mockResolvedValueOnce({
      id: "c-1",
      code: "PIZZA5",
      userId: "user-1",
      usedAt: null,
      expiresAt: futureDate,
      minOrderAmount: 10,
      discountAmount: 15,
      couponTemplate: { title: "Sconto Pizza", isActive: true },
    });

    const res = await POST(
      makeReq({ code: "  pizza5  ", orderSubtotal: 12 })
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      success: true,
      data: {
        id: "c-1",
        code: "PIZZA5",
        title: "Sconto Pizza",
        discountAmount: 15,
        effectiveDiscount: 12,
        minOrderAmount: 10,
        expiresAt: futureDate.toISOString(),
      },
    });
    expect(mocks.findFirstCoupon).toHaveBeenCalledWith({
      where: { code: "PIZZA5", userId: "user-1" },
      include: { couponTemplate: true },
    });
  });

  it("gestisce coupon non trovato (404), template disattivato, già usato, scaduto o spesa minima non raggiunta (400)", async () => {
    mocks.findFirstCoupon.mockResolvedValueOnce(null);
    expect(
      (await POST(makeReq({ code: "NOPE", orderSubtotal: 20 }))).status
    ).toBe(404);

    mocks.findFirstCoupon.mockResolvedValueOnce({
      id: "c-2",
      code: "OFF",
      userId: "user-1",
      usedAt: null,
      expiresAt: new Date(Date.now() + 86400000),
      minOrderAmount: 0,
      discountAmount: 5,
      couponTemplate: { title: "Off", isActive: false },
    });
    expect(
      (await POST(makeReq({ code: "OFF", orderSubtotal: 20 }))).status
    ).toBe(400);

    mocks.findFirstCoupon.mockResolvedValueOnce({
      id: "c-3",
      code: "USED",
      userId: "user-1",
      usedAt: new Date(),
      expiresAt: new Date(Date.now() + 86400000),
      minOrderAmount: 0,
      discountAmount: 5,
      couponTemplate: { title: "Used", isActive: true },
    });
    expect(
      (await POST(makeReq({ code: "USED", orderSubtotal: 20 }))).status
    ).toBe(400);

    mocks.findFirstCoupon.mockResolvedValueOnce({
      id: "c-4",
      code: "EXP",
      userId: "user-1",
      usedAt: null,
      expiresAt: new Date(Date.now() - 1000),
      minOrderAmount: 0,
      discountAmount: 5,
      couponTemplate: { title: "Exp", isActive: true },
    });
    expect(
      (await POST(makeReq({ code: "EXP", orderSubtotal: 20 }))).status
    ).toBe(400);

    mocks.findFirstCoupon.mockResolvedValueOnce({
      id: "c-5",
      code: "MIN25",
      userId: "user-1",
      usedAt: null,
      expiresAt: new Date(Date.now() + 86400000),
      minOrderAmount: 25,
      discountAmount: 5,
      couponTemplate: { title: "Min 25", isActive: true },
    });
    expect(
      (await POST(makeReq({ code: "MIN25", orderSubtotal: 15 }))).status
    ).toBe(400);
  });

  it("applica rate limit (429) dopo troppi tentativi", async () => {
    mocks.findFirstCoupon.mockResolvedValue(null);

    for (let i = 0; i < 30; i++) {
      const r = await POST(
        makeReq({ code: "TEST", orderSubtotal: 20 }, "10.0.0.88")
      );
      expect(r.status).toBe(404);
    }

    const blocked = await POST(
      makeReq({ code: "TEST", orderSubtotal: 20 }, "10.0.0.88")
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
  });
});