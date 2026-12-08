//tests/api/profile.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextResponse } from "next/server";

const mocks = vi.hoisted(() => {
  return {
    findUniqueUser: vi.fn(),
    findFirstUser: vi.fn(),
    updateUser: vi.fn(),
    findManyTemplates: vi.fn(),
    getSessionUserId: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: mocks.findUniqueUser,
      findFirst: mocks.findFirstUser,
      update: mocks.updateUser,
    },
    couponTemplate: {
      findMany: mocks.findManyTemplates,
    },
  },
}));

vi.mock("../../src/lib/auth", () => ({
  getSessionUserId: mocks.getSessionUserId,
  requireApiRole: mocks.requireApiRole,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

import { GET, PATCH } from "../../src/app/api/profile/route";

function makePatchReq(body?: unknown) {
  return new Request("http://localhost:3000/api/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body:
      body !== undefined
        ? typeof body === "string"
          ? body
          : JSON.stringify(body)
        : undefined,
  });
}

describe("API /api/profile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.getSessionUserId.mockResolvedValue("usr-1");
    mocks.findFirstUser.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocca non autenticati (401) o ruoli non autorizzati (403)", async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: "Accesso negato" },
        { status: 403 }
      ),
    });
    expect((await GET()).status).toBe(403);

    mocks.getSessionUserId.mockResolvedValueOnce(null);
    expect((await GET()).status).toBe(401);
  });

  it("GET restituisce profilo, coupon e rewardStoreTemplates con Cache-Control: no-store", async () => {
    mocks.findUniqueUser.mockResolvedValueOnce({
      id: "usr-1",
      name: "Mario Rossi",
      email: "mario@example.com",
      role: "cliente",
      phone: "+393331234567",
      points: 250,
      lastOrderAt: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      coupons: [
        {
          id: "c-1",
          code: "PIZZA10",
          discountAmount: "10.00",
          minOrderAmount: "20.00",
          couponTemplate: null,
        },
      ],
    });
    mocks.findManyTemplates.mockResolvedValueOnce([
      {
        id: 3,
        title: "Sconto 5€",
        description: "Valido su ordini da 15€",
        discountAmount: "5.00",
        minOrderAmount: "15.00",
        validityDays: 30,
        source: "REWARD_STORE",
        pointsCost: 100,
        isActive: true,
      },
    ]);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.coupons[0].discountAmount).toBe(10);
    expect(json.data.rewardStoreTemplates).toEqual([
      {
        id: "3",
        title: "Sconto 5€",
        description: "Valido su ordini da 15€",
        discountAmount: 5,
        minOrderAmount: 15,
        validityDays: 30,
        source: "REWARD_STORE",
        pointsCost: 100,
        isActive: true,
      },
    ]);
  });

  it("PATCH rifiuta array o body vuoto (400), rileva telefono duplicato (409) e aggiorna il profilo", async () => {
    expect((await PATCH(makePatchReq(["Mario"]))).status).toBe(400);
    expect((await PATCH(makePatchReq({}))).status).toBe(400);

    mocks.findFirstUser.mockResolvedValueOnce({ id: "usr-2" });
    const dupPhoneRes = await PATCH(makePatchReq({ phone: "+39333000111" }));
    expect(dupPhoneRes.status).toBe(409);
    expect((await dupPhoneRes.json()).field).toBe("phone");

    mocks.findFirstUser.mockResolvedValueOnce(null);
    mocks.updateUser.mockResolvedValueOnce({
      id: "usr-1",
      name: "Mario Rossi",
      email: "mario@example.com",
      role: "cliente",
      phone: "+39333999888",
      points: 250,
      lastOrderAt: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });

    const okRes = await PATCH(makePatchReq({ phone: "+39333999888" }));
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Cache-Control")).toBe("no-store");
    expect((await okRes.json()).data.phone).toBe("+39333999888");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/profilo");
  });
});