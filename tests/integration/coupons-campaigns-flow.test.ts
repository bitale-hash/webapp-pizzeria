//tests/integration/coupons-campaigns-flow.test.ts

import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { prisma } from "../../src/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionUserId,
  hashPassword,
} from "../../src/lib/auth";
import {
  GET as getCouponTemplates,
  POST as createCouponTemplate,
} from "../../src/app/api/coupon-templates/route";
import {
  PATCH as patchCouponTemplate,
  DELETE as deleteCouponTemplate,
} from "../../src/app/api/coupon-templates/[id]/route";
import {
  POST as redeemCoupon,
  resetCouponRedeemRateStore,
} from "../../src/app/api/coupons/redeem/route";
import {
  POST as validateCoupon,
  resetCouponValidateRateStore,
} from "../../src/app/api/coupons/validate/route";
import {
  POST as broadcastPromo,
  resetPromoBroadcastRateStore,
} from "../../src/app/api/coupons/promo/broadcast/route";
import {
  POST as runReEngagement,
  resetReEngagementRateStore,
} from "../../src/app/api/coupons/re-engagement/run/route";

const cookieJar = vi.hoisted(() => new Map<string, string>());

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      const value = cookieJar.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      cookieJar.set(name, value);
    },
    delete: (name: string) => {
      cookieJar.delete(name);
    },
  })),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

const TEST_PREFIX = "int-cpn-";

async function setSessionCookie(userId: string | null) {
  if (!userId) {
    cookieJar.delete(SESSION_COOKIE_NAME);
    return;
  }
  cookieJar.set(SESSION_COOKIE_NAME, signSessionUserId(userId));
}

function makeJsonRequest(url: string, method: string, body?: unknown) {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("Integration Flow: Coupon Templates, Redeem, Validate e Campagne", () => {
  const createdUserIds: string[] = [];
  const createdTemplateIds: string[] = [];
  const createdUserCouponIds: string[] = [];
  const createdOrderIds: string[] = [];

  async function createTestUser(role: "admin" | "cliente", points = 0) {
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const id = `${TEST_PREFIX}user-${unique}`;
    const user = await prisma.user.create({
      data: {
        id,
        name: `Cpn ${role}`,
        email: `${id}@test.local`,
        passwordHash: hashPassword("CouponTestPass123!"),
        role,
        points,
      },
    });
    createdUserIds.push(user.id);
    return user;
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    resetCouponRedeemRateStore();
    resetCouponValidateRateStore();
    resetPromoBroadcastRateStore();
    resetReEngagementRateStore();
    await setSessionCookie(null);
  });

  afterAll(async () => {
    await setSessionCookie(null);

    const extraCoupons = await prisma.userCoupon.findMany({
      where: {
        OR: [
          { id: { in: createdUserCouponIds } },
          { couponTemplateId: { in: createdTemplateIds } },
          { userId: { in: createdUserIds } },
        ],
      },
      select: { id: true },
    });
    if (extraCoupons.length > 0) {
      await prisma.userCoupon.deleteMany({
        where: { id: { in: extraCoupons.map((c) => c.id) } },
      });
    }

    if (createdTemplateIds.length > 0) {
      await prisma.couponTemplate.deleteMany({
        where: { id: { in: createdTemplateIds } },
      });
    }

    if (createdOrderIds.length > 0) {
      await prisma.order.deleteMany({
        where: { id: { in: createdOrderIds } },
      });
    }

    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }

    await prisma.$disconnect();
  });

  it("1. Controllo accessi (401/403) su template, redeem, validate e campagne", async () => {
    expect((await getCouponTemplates()).status).toBe(401);
    expect(
      (
        await redeemCoupon(
          makeJsonRequest("http://localhost:3000/api/coupons/redeem", "POST", {
            templateId: "tpl-1",
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await validateCoupon(
          makeJsonRequest(
            "http://localhost:3000/api/coupons/validate",
            "POST",
            { code: "TEST", orderSubtotal: 20 }
          )
        )
      ).status
    ).toBe(401);

    const client = await createTestUser("cliente", 0);
    await setSessionCookie(client.id);

    expect((await getCouponTemplates()).status).toBe(403);
    expect(
      (
        await broadcastPromo(
          makeJsonRequest(
            "http://localhost:3000/api/coupons/promo/broadcast",
            "POST",
            { templateId: "tpl-1" }
          )
        )
      ).status
    ).toBe(403);
    expect(
      (
        await runReEngagement(
          makeJsonRequest(
            "http://localhost:3000/api/coupons/re-engagement/run",
            "POST"
          )
        )
      ).status
    ).toBe(403);
  });

  it("2. CRUD CouponTemplate, riscatto con punti (/api/coupons/redeem) e validazione (/api/coupons/validate)", async () => {
    const admin = await createTestUser("admin", 0);
    await setSessionCookie(admin.id);

    // discountAmount / 2 > minOrderAmount -> 400
    const badTpl = await createCouponTemplate(
      makeJsonRequest("http://localhost:3000/api/coupon-templates", "POST", {
        title: "Sconto Non Valido",
        discountAmount: 15,
        minOrderAmount: 5,
        source: "REWARD_STORE",
        pointsCost: 100,
      })
    );
    expect(badTpl.status).toBe(400);

    // Crea template REWARD_STORE valido -> 201
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;
    const createTplRes = await createCouponTemplate(
      makeJsonRequest("http://localhost:3000/api/coupon-templates", "POST", {
        title: `${TEST_PREFIX}Bonus ${stamp}`,
        description: "5 euro su almeno 15 euro",
        discountAmount: 5,
        minOrderAmount: 15,
        validityDays: 7,
        source: "REWARD_STORE",
        pointsCost: 200,
        isActive: true,
      })
    );
    expect(createTplRes.status).toBe(201);
    const tplJson = await createTplRes.json();
    expect(tplJson.success).toBe(true);
    const templateId = String(tplJson.data.id);
    createdTemplateIds.push(templateId);

    // Cliente con punti insufficienti -> 400
    const poorClient = await createTestUser("cliente", 50);
    await setSessionCookie(poorClient.id);
    const poorRedeem = await redeemCoupon(
      makeJsonRequest("http://localhost:3000/api/coupons/redeem", "POST", {
        templateId,
      })
    );
    expect(poorRedeem.status).toBe(400);

    // Cliente con punti sufficienti -> 201 e punti scalati a 150
    const richClient = await createTestUser("cliente", 350);
    await setSessionCookie(richClient.id);
    const richRedeem = await redeemCoupon(
      makeJsonRequest("http://localhost:3000/api/coupons/redeem", "POST", {
        templateId,
      })
    );
    expect(richRedeem.status).toBe(201);
    const redeemJson = await richRedeem.json();
    expect(redeemJson.success).toBe(true);
    expect(redeemJson.data.remainingPoints).toBe(150);
    const couponCode = String(redeemJson.data.coupon.code);
    createdUserCouponIds.push(String(redeemJson.data.coupon.id));

    // Subtotale sotto il minimo (10 < 15) -> 400
    const lowSubRes = await validateCoupon(
      makeJsonRequest("http://localhost:3000/api/coupons/validate", "POST", {
        code: couponCode,
        orderSubtotal: 10,
      })
    );
    expect(lowSubRes.status).toBe(400);

    // Subtotale valido (25 >= 15) -> 200 con effectiveDiscount 5
    const validRes = await validateCoupon(
      makeJsonRequest("http://localhost:3000/api/coupons/validate", "POST", {
        code: couponCode,
        orderSubtotal: 25,
      })
    );
    expect(validRes.status).toBe(200);
    const validJson = await validRes.json();
    expect(validJson.success).toBe(true);
    expect(validJson.data.effectiveDiscount).toBe(5);

    // Admin PATCH e DELETE template
    await setSessionCookie(admin.id);
    const patchRes = await patchCouponTemplate(
      makeJsonRequest(
        `http://localhost:3000/api/coupon-templates/${templateId}`,
        "PATCH",
        { isActive: false }
      ),
      { params: Promise.resolve({ id: templateId }) }
    );
    expect(patchRes.status).toBe(200);
    expect((await patchRes.json()).data.isActive).toBe(false);

    // Elimina prima lo UserCoupon creato per evitare eventuali FK
    await prisma.userCoupon.deleteMany({
      where: { id: { in: createdUserCouponIds } },
    });
    createdUserCouponIds.length = 0;

    const delRes = await deleteCouponTemplate(
      makeJsonRequest(
        `http://localhost:3000/api/coupon-templates/${templateId}`,
        "DELETE"
      ),
      { params: Promise.resolve({ id: templateId }) }
    );
    expect(delRes.status).toBe(200);
    const idx = createdTemplateIds.indexOf(templateId);
    if (idx !== -1) createdTemplateIds.splice(idx, 1);
  });

  it("3. Campagne PROMO broadcast e RE_ENGAGEMENT run", async () => {
    const admin = await createTestUser("admin", 0);
    const client = await createTestUser("cliente", 0);
    await setSessionCookie(admin.id);

    const stamp = `${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;

    // Template PROMO
    const promoRes = await createCouponTemplate(
      makeJsonRequest("http://localhost:3000/api/coupon-templates", "POST", {
        title: `${TEST_PREFIX}Promo ${stamp}`,
        discountAmount: 4,
        minOrderAmount: 10,
        validityDays: 5,
        source: "PROMO",
        isActive: true,
      })
    );
    expect(promoRes.status).toBe(201);
    const promoId = String((await promoRes.json()).data.id);
    createdTemplateIds.push(promoId);

    const broadcastRes = await broadcastPromo(
      makeJsonRequest(
        "http://localhost:3000/api/coupons/promo/broadcast",
        "POST",
        { templateId: promoId }
      )
    );
    expect(broadcastRes.status).toBe(200);
    expect((await broadcastRes.json()).success).toBe(true);

    // Template RE_ENGAGEMENT + ordine vecchio per il cliente
    const oldOrderId = `${TEST_PREFIX}old-ord-${stamp}`;
    await prisma.order.create({
      data: {
        id: oldOrderId,
        userId: client.id,
        customerName: client.name,
        pickupTime: "20:00",
        orderType: "counter",
        status: "completed",
        totalPrice: 18,
        createdAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
      },
    });
    createdOrderIds.push(oldOrderId);

    const reEngTplRes = await createCouponTemplate(
      makeJsonRequest("http://localhost:3000/api/coupon-templates", "POST", {
        title: `${TEST_PREFIX}ReEngage ${stamp}`,
        discountAmount: 6,
        minOrderAmount: 15,
        validityDays: 10,
        source: "RE_ENGAGEMENT",
        inactiveDays: 30,
        cooldownDays: 60,
        isActive: true,
      })
    );
    expect(reEngTplRes.status).toBe(201);
    const reEngId = String((await reEngTplRes.json()).data.id);
    createdTemplateIds.push(reEngId);

    const runRes = await runReEngagement(
      makeJsonRequest(
        "http://localhost:3000/api/coupons/re-engagement/run",
        "POST"
      )
    );
    expect(runRes.status).toBe(200);
    expect((await runRes.json()).success).toBe(true);
  });
});