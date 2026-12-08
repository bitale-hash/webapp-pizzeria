//tests/api/coupon-templates.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextResponse } from "next/server";

const mocks = vi.hoisted(() => {
  return {
    findManyTemplates: vi.fn(),
    createTemplate: vi.fn(),
    findManyUsers: vi.fn(),
    createManyCoupons: vi.fn(),
    transaction: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    couponTemplate: {
      findMany: mocks.findManyTemplates,
      create: mocks.createTemplate,
    },
    user: {
      findMany: mocks.findManyUsers,
    },
    userCoupon: {
      createMany: mocks.createManyCoupons,
    },
    $transaction: mocks.transaction,
  },
}));

vi.mock("../../src/lib/auth", () => ({
  requireApiRole: mocks.requireApiRole,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

import { GET, POST } from "../../src/app/api/coupon-templates/route";

function makePostReq(body?: unknown) {
  return new Request("http://localhost:3000/api/coupon-templates", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body:
      body !== undefined
        ? typeof body === "string"
          ? body
          : JSON.stringify(body)
        : undefined,
  });
}

describe("API /api/coupon-templates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.transaction.mockImplementation(async (cb) =>
      cb({
        couponTemplate: { create: mocks.createTemplate },
        user: { findMany: mocks.findManyUsers },
        userCoupon: { createMany: mocks.createManyCoupons },
      })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("GET blocca non admin e restituisce i template ordinati per createdAt desc", async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: "Accesso negato" },
        { status: 403 }
      ),
    });
    expect((await GET()).status).toBe(403);

    mocks.findManyTemplates.mockResolvedValueOnce([
      {
        id: "t-1",
        title: "Sconto 5€",
        description: null,
        discountAmount: "5.00",
        minOrderAmount: "20.00",
        validityDays: 14,
        source: "REWARD_STORE",
        pointsCost: 250,
        inactiveDays: null,
        cooldownDays: null,
        isActive: true,
      },
    ]);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      success: true,
      data: [
        {
          id: "t-1",
          title: "Sconto 5€",
          description: null,
          discountAmount: 5,
          minOrderAmount: 20,
          validityDays: 14,
          source: "REWARD_STORE",
          pointsCost: 250,
          inactiveDays: null,
          cooldownDays: null,
          isActive: true,
        },
      ],
    });
  });

  it("POST rifiuta JSON non valido, array, booleani o violazione discountAmount / 2 <= minOrderAmount (400)", async () => {
    expect((await POST(makePostReq("{bad"))).status).toBe(400);
    expect((await POST(makePostReq([{ title: "Promo" }]))).status).toBe(400);
    expect(
      (
        await POST(
          makePostReq({
            title: "Bool test",
            discountAmount: true,
          })
        )
      ).status
    ).toBe(400);
    expect(
      (
        await POST(
          makePostReq({
            title: "Sconto eccessivo",
            discountAmount: 32,
            minOrderAmount: 15,
          })
        )
      ).status
    ).toBe(400);
  });

  it("POST crea template PROMO attivo e assegna i coupon a tutti i clienti", async () => {
    mocks.createTemplate.mockResolvedValueOnce({
      id: "t-promo",
      title: "Promo Venerdì",
      description: "Sconto speciale",
      discountAmount: "4.00",
      minOrderAmount: "15.00",
      validityDays: 7,
      source: "PROMO",
      pointsCost: null,
      inactiveDays: null,
      cooldownDays: null,
      isActive: true,
    });
    mocks.findManyUsers.mockResolvedValueOnce([{ id: "c1" }, { id: "c2" }]);
    mocks.createManyCoupons.mockResolvedValueOnce({ count: 2 });

    const res = await POST(
      makePostReq({
        title: "Promo Venerdì",
        description: "Sconto speciale",
        discountAmount: 4,
        minOrderAmount: 15,
        validityDays: 7,
        source: "PROMO",
        isActive: true,
      })
    );

    expect(res.status).toBe(201);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.assignedCount).toBe(2);
    expect(mocks.createManyCoupons).toHaveBeenCalledWith(
      expect.objectContaining({
        skipDuplicates: true,
        data: expect.arrayContaining([
          expect.objectContaining({ userId: "c1", couponTemplateId: "t-promo" }),
          expect.objectContaining({ userId: "c2", couponTemplateId: "t-promo" }),
        ]),
      })
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/coupons");
  });

  it("POST gestisce P2002 (409) e errori generici (500)", async () => {
    mocks.transaction.mockRejectedValueOnce({ code: "P2002" });
    const dupRes = await POST(
      makePostReq({ title: "Dup", discountAmount: 5 })
    );
    expect(dupRes.status).toBe(409);

    mocks.transaction.mockRejectedValueOnce(new Error("DB error"));
    const errRes = await POST(
      makePostReq({ title: "Err", discountAmount: 5 })
    );
    expect(errRes.status).toBe(500);
  });
});