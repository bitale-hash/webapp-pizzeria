//tests/api/coupons-redeem.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mocks = vi.hoisted(() => {
  return {
    getSessionUserId: vi.fn(),
    findUniqueTemplate: vi.fn(),
    findUniqueUser: vi.fn(),
    updateUser: vi.fn(),
    createUserCoupon: vi.fn(),
    transaction: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    couponTemplate: {
      findUnique: mocks.findUniqueTemplate,
    },
    user: {
      findUnique: mocks.findUniqueUser,
      update: mocks.updateUser,
    },
    userCoupon: {
      create: mocks.createUserCoupon,
    },
    $transaction: mocks.transaction,
  },
}));

vi.mock("../../src/lib/auth", () => ({
  getSessionUserId: mocks.getSessionUserId,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

import {
  POST,
  resetCouponRedeemRateStore,
} from "../../src/app/api/coupons/redeem/route";

function makeReq(body?: unknown, ip = "192.168.40.10") {
  return new Request("http://localhost:3000/api/coupons/redeem", {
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

describe("API /api/coupons/redeem", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetCouponRedeemRateStore();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getSessionUserId.mockResolvedValue("user-1");
    mocks.transaction.mockImplementation(async (cb) =>
      cb({
        couponTemplate: { findUnique: mocks.findUniqueTemplate },
        user: {
          findUnique: mocks.findUniqueUser,
          update: mocks.updateUser,
        },
        userCoupon: { create: mocks.createUserCoupon },
      })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("restituisce 401 se l'utente non è autenticato", async () => {
    mocks.getSessionUserId.mockResolvedValueOnce(null);
    const res = await POST(makeReq({ templateId: "tpl-1" }));
    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("rifiuta JSON non valido, array, templateId mancante o path traversal (400)", async () => {
    expect((await POST(makeReq("{bad"))).status).toBe(400);
    expect((await POST(makeReq(["tpl-1"]))).status).toBe(400);
    expect((await POST(makeReq({}))).status).toBe(400);
    expect((await POST(makeReq({ templateId: "../evil" }))).status).toBe(400);
  });

  it("riscatta il coupon, scala i punti, crea userCoupon e revalida i path", async () => {
    mocks.findUniqueTemplate.mockResolvedValueOnce({
      id: "tpl-pizza-5",
      title: "Sconto 5€",
      isActive: true,
      source: "REWARD_STORE",
      pointsCost: 200,
      validityDays: 14,
      discountAmount: 5,
      minOrderAmount: 15,
    });
    mocks.findUniqueUser.mockResolvedValueOnce({ id: "user-1", points: 350 });
    mocks.updateUser.mockResolvedValueOnce({ points: 150 });
    mocks.createUserCoupon.mockResolvedValueOnce({
      id: "uc-1",
      userId: "user-1",
      couponTemplateId: "tpl-pizza-5",
      code: "PUNTI-ABCD1234",
      discountAmount: 5,
      minOrderAmount: 15,
      couponTemplate: { id: "tpl-pizza-5", title: "Sconto 5€" },
    });

    const res = await POST(makeReq({ templateId: "  tpl-pizza-5  " }));
    expect(res.status).toBe(201);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.remainingPoints).toBe(150);
    expect(json.data.coupon.code).toMatch(/^PUNTI-[A-F0-9]{8}$/);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/profilo");
  });

  it("gestisce punti insufficienti (400), utente mancante (404), P2025 (400) e P2002 (409)", async () => {
    mocks.findUniqueTemplate.mockResolvedValueOnce({
      id: "tpl-1",
      isActive: true,
      source: "REWARD_STORE",
      pointsCost: 500,
    });
    mocks.findUniqueUser.mockResolvedValueOnce({ id: "user-1", points: 100 });

    const lowPointsRes = await POST(makeReq({ templateId: "tpl-1" }));
    expect(lowPointsRes.status).toBe(400);

    mocks.findUniqueTemplate.mockResolvedValueOnce({
      id: "tpl-1",
      isActive: true,
      source: "REWARD_STORE",
      pointsCost: 100,
    });
    mocks.findUniqueUser.mockResolvedValueOnce(null);

    const noUserRes = await POST(makeReq({ templateId: "tpl-1" }));
    expect(noUserRes.status).toBe(404);

    mocks.transaction.mockRejectedValueOnce({ code: "P2025" });
    expect((await POST(makeReq({ templateId: "tpl-1" }))).status).toBe(400);

    mocks.transaction.mockRejectedValueOnce({ code: "P2002" });
    expect((await POST(makeReq({ templateId: "tpl-1" }))).status).toBe(409);
  });

  it("applica rate limit (429) dopo troppe richieste", async () => {
    mocks.findUniqueTemplate.mockResolvedValue({
      id: "tpl-1",
      isActive: true,
      source: "REWARD_STORE",
      pointsCost: 50,
    });
    mocks.findUniqueUser.mockResolvedValue({ id: "user-1", points: 1000 });
    mocks.updateUser.mockResolvedValue({ points: 950 });
    mocks.createUserCoupon.mockResolvedValue({ id: "uc-x", code: "PUNTI-11112222" });

    for (let i = 0; i < 20; i++) {
      const r = await POST(makeReq({ templateId: "tpl-1" }, "10.0.0.55"));
      expect(r.status).toBe(201);
    }

    const blocked = await POST(makeReq({ templateId: "tpl-1" }, "10.0.0.55"));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
  });
});