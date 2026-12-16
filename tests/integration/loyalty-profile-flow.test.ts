//tests/integration/loyalty-profile-flow.test.ts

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
import {
  GET as getProfile,
  PATCH as patchProfile,
} from "../../src/app/api/profile/route";
import {
  GET as getProfileById,
  PATCH as patchProfileById,
} from "../../src/app/api/profile/[id]/route";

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

const TEST_USER_PREFIX = "int-loy-user-";

async function setSessionCookie(userId: string | null) {
  if (!userId) {
    cookieJar.delete(SESSION_COOKIE_NAME);
    return;
  }
  cookieJar.set(SESSION_COOKIE_NAME, signSessionUserId(userId));
}

function makeJsonRequest(
  url: string,
  method: "POST" | "PATCH" | "DELETE",
  body?: unknown
) {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("Integration Flow: Coupon Templates, Punti Fedeltà, Automazioni e Profilo", () => {
  const createdUserIds: string[] = [];
  const createdTemplateIds: string[] = [];
  const createdCouponIds: string[] = [];

  async function createTestUser(
    role: "admin" | "cliente" | "gestore",
    options?: {
      points?: number;
      lastOrderAt?: Date | null;
      createdAt?: Date;
      phone?: string | null;
    }
  ) {
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const id = `${TEST_USER_PREFIX}${unique}`;
    const user = await prisma.user.create({
      data: {
        id,
        name: `Loyalty ${role}`,
        email: `${id}@test.local`,
        passwordHash: hashPassword("LoyaltyTestPass123!"),
        role,
        points: options?.points ?? 0,
        phone: options?.phone ?? null,
        lastOrderAt: options?.lastOrderAt ?? new Date(),
        ...(options?.createdAt ? { createdAt: options.createdAt } : {}),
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

    if (createdCouponIds.length > 0) {
      await prisma.userCoupon.deleteMany({
        where: { id: { in: createdCouponIds } },
      });
    }

    if (createdTemplateIds.length > 0) {
      await prisma.userCoupon.deleteMany({
        where: { couponTemplateId: { in: createdTemplateIds } },
      });
      await prisma.couponTemplate.deleteMany({
        where: { id: { in: createdTemplateIds } },
      });
    }

    if (createdUserIds.length > 0) {
      await prisma.userCoupon.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }

    await prisma.$disconnect();
  });

  it("1. Coupon Templates: crea REWARD_STORE, aggiorna stato/titolo, elenca ed elimina", async () => {
    const admin = await createTestUser("admin");
    await setSessionCookie(admin.id);

    const stamp = Date.now();
    const createRes = await createCouponTemplate(
      makeJsonRequest("http://localhost:3000/api/coupon-templates", "POST", {
        title: `Sconto 5€ Fedeltà ${stamp}`,
        description: "Valido su ordini dal minimo indicato",
        discountAmount: 5,
        minOrderAmount: 15,
        validityDays: 14,
        source: "REWARD_STORE",
        pointsCost: 200,
        isActive: true,
      })
    );
    expect(createRes.status).toBe(201);
    const createdJson = await createRes.json();
    const templateId = String(createdJson.data.id);
    createdTemplateIds.push(templateId);
    expect(createdJson.data.pointsCost).toBe(200);
    expect(createdJson.data.isActive).toBe(true);

    const patchRes = await patchCouponTemplate(
      makeJsonRequest(
        `http://localhost:3000/api/coupon-templates/${encodeURIComponent(templateId)}`,
        "PATCH",
        {
          title: `Sconto 5€ Aggiornato ${stamp}`,
          isActive: true,
        }
      ),
      { params: Promise.resolve({ id: templateId }) }
    );
    expect(patchRes.status).toBe(200);
    const patchJson = await patchRes.json();
    expect(patchJson.data.title).toBe(`Sconto 5€ Aggiornato ${stamp}`);

    const listRes = await getCouponTemplates();
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(
      listJson.data.some((t: { id: string }) => t.id === templateId)
    ).toBe(true);

    const delRes = await deleteCouponTemplate(
      makeJsonRequest(
        `http://localhost:3000/api/coupon-templates/${encodeURIComponent(templateId)}`,
        "DELETE"
      ),
      { params: Promise.resolve({ id: templateId }) }
    );
    expect(delRes.status).toBe(200);
    createdTemplateIds.splice(createdTemplateIds.indexOf(templateId), 1);
  });

  it("2. Riscatto coupon con punti e validazione (insufficienza punti, importo minimo e sconto effettivo)", async () => {
    const admin = await createTestUser("admin");
    const poorClient = await createTestUser("cliente", { points: 50 });
    const richClient = await createTestUser("cliente", { points: 300 });

    await setSessionCookie(admin.id);
    const stamp = Date.now();
    const tplRes = await createCouponTemplate(
      makeJsonRequest("http://localhost:3000/api/coupon-templates", "POST", {
        title: `Buono 6€ ${stamp}`,
        discountAmount: 6,
        minOrderAmount: 20,
        validityDays: 10,
        source: "REWARD_STORE",
        pointsCost: 150,
        isActive: true,
      })
    );
    expect(tplRes.status).toBe(201);
    const templateId = String((await tplRes.json()).data.id);
    createdTemplateIds.push(templateId);

    // Tentativo riscatto con punti insufficienti -> 400
    await setSessionCookie(poorClient.id);
    const poorRedeemRes = await redeemCoupon(
      makeJsonRequest("http://localhost:3000/api/coupons/redeem", "POST", {
        templateId,
      })
    );
    expect(poorRedeemRes.status).toBe(400);

    // Riscatto riuscito con richClient (300 - 150 = 150 pt)
    await setSessionCookie(richClient.id);
    const okRedeemRes = await redeemCoupon(
      makeJsonRequest("http://localhost:3000/api/coupons/redeem", "POST", {
        templateId,
      })
    );
    expect(okRedeemRes.status).toBe(201);
    const okRedeemJson = await okRedeemRes.json();
    expect(okRedeemJson.success).toBe(true);
    expect(okRedeemJson.data.remainingPoints).toBe(150);

    const createdCoupon = okRedeemJson.data.coupon;
    createdCouponIds.push(String(createdCoupon.id));

    // Validazione con subtotale sotto il minimo (15 < 20) -> 400
    const lowSubRes = await validateCoupon(
      makeJsonRequest("http://localhost:3000/api/coupons/validate", "POST", {
        code: createdCoupon.code,
        orderSubtotal: 15,
      })
    );
    expect(lowSubRes.status).toBe(400);

    // Validazione valida con subtotale 25 -> sconto effettivo 6€
    const validRes = await validateCoupon(
      makeJsonRequest("http://localhost:3000/api/coupons/validate", "POST", {
        code: createdCoupon.code,
        orderSubtotal: 25,
      })
    );
    expect(validRes.status).toBe(200);
    const validJson = await validRes.json();
    expect(validJson.success).toBe(true);
    expect(Number(validJson.data.effectiveDiscount)).toBe(6);

    // Un altro utente non può validare un coupon non associato al proprio account -> 404
    await setSessionCookie(poorClient.id);
    const foreignRes = await validateCoupon(
      makeJsonRequest("http://localhost:3000/api/coupons/validate", "POST", {
        code: createdCoupon.code,
        orderSubtotal: 25,
      })
    );
    expect(foreignRes.status).toBe(404);
  });

  it("3. Automazioni Promo Broadcast e Re-engagement: assegna coupon ed evita duplicati entro il cooldown", async () => {
    const admin = await createTestUser("admin");
    const stamp = Date.now();

    // Cliente inattivo da 45 giorni per testare re-engagement
    const inactiveClient = await createTestUser("cliente", {
      lastOrderAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
    });

    await setSessionCookie(admin.id);

    // Crea template RE_ENGAGEMENT (inattività >= 30gg, cooldown 90gg)
    const reEngTpl = await prisma.couponTemplate.create({
      data: {
        title: `Ci Manchi ${stamp}`,
        discountAmount: 3,
        minOrderAmount: 10,
        validityDays: 14,
        source: "RE_ENGAGEMENT",
        inactiveDays: 30,
        cooldownDays: 90,
        isActive: true,
      },
    });
    createdTemplateIds.push(reEngTpl.id);

    const run1Res = await runReEngagement(
      makeJsonRequest(
        "http://localhost:3000/api/coupons/re-engagement/run",
        "POST"
      )
    );
    expect(run1Res.status).toBe(200);
    const run1Json = await run1Res.json();
    expect(run1Json.success).toBe(true);
    expect(run1Json.data.issuedCount).toBeGreaterThanOrEqual(1);

    const issuedReEng = await prisma.userCoupon.findFirst({
      where: {
        userId: inactiveClient.id,
        couponTemplateId: reEngTpl.id,
      },
    });
    expect(issuedReEng).not.toBeNull();
    if (issuedReEng) createdCouponIds.push(String(issuedReEng.id));

    // Seconda esecuzione immediata deve saltare per cooldown
    const run2Res = await runReEngagement(
      makeJsonRequest(
        "http://localhost:3000/api/coupons/re-engagement/run",
        "POST"
      )
    );
    expect(run2Res.status).toBe(200);
    const run2Json = await run2Res.json();
    expect(run2Json.data.skippedCooldownOrExisting).toBeGreaterThanOrEqual(1);

    // Crea template PROMO inattivo e attivalo prima del broadcast
    const promoTpl = await prisma.couponTemplate.create({
      data: {
        title: `Promo Weekend ${stamp}`,
        discountAmount: 4,
        minOrderAmount: 12,
        validityDays: 7,
        source: "PROMO",
        isActive: false,
      },
    });
    createdTemplateIds.push(promoTpl.id);

    // Broadcast su template non attivo deve restituire 400
    const inactiveBroadcastRes = await broadcastPromo(
      makeJsonRequest(
        "http://localhost:3000/api/coupons/promo/broadcast",
        "POST",
        { templateId: promoTpl.id }
      )
    );
    expect(inactiveBroadcastRes.status).toBe(400);

    // Attivazione template e broadcast
    await prisma.couponTemplate.update({
      where: { id: promoTpl.id },
      data: { isActive: true },
    });

    const okBroadcastRes = await broadcastPromo(
      makeJsonRequest(
        "http://localhost:3000/api/coupons/promo/broadcast",
        "POST",
        { templateId: promoTpl.id }
      )
    );
    expect(okBroadcastRes.status).toBe(200);
    const okBroadcastJson = await okBroadcastRes.json();
    expect(okBroadcastJson.success).toBe(true);
    expect(okBroadcastJson.data.issuedCount).toBeGreaterThanOrEqual(1);

    const promoCoupons = await prisma.userCoupon.findMany({
      where: { couponTemplateId: promoTpl.id },
      select: { id: true },
    });
    for (const c of promoCoupons) createdCouponIds.push(String(c.id));
  });

  it("4. Profilo Utente (/api/profile e /api/profile/[id]): lettura, aggiornamento, conflitto email/telefono e autorizzazioni", async () => {
    const clientA = await createTestUser("cliente", {
      points: 120,
      phone: "+393331112233",
    });
    const clientB = await createTestUser("cliente", {
      points: 40,
      phone: "+393334445566",
    });
    const admin = await createTestUser("admin");

    // Lettura e aggiornamento proprio profilo via /api/profile
    await setSessionCookie(clientA.id);
    const getRes = await getProfile();
    expect(getRes.status).toBe(200);
    const getJson = await getRes.json();
    expect(getJson.data.id).toBe(clientA.id);
    expect(getJson.data.points).toBe(120);

    const patchOkRes = await patchProfile(
      makeJsonRequest("http://localhost:3000/api/profile", "PATCH", {
        name: "Cliente Aggiornato",
        phone: "+393339998877",
      })
    );
    expect(patchOkRes.status).toBe(200);
    const patchOkJson = await patchOkRes.json();
    expect(patchOkJson.data.name).toBe("Cliente Aggiornato");
    expect(patchOkJson.data.phone).toBe("+393339998877");

    // Conflitto telefono già in uso da clientB -> 409
    const conflictPhoneRes = await patchProfile(
      makeJsonRequest("http://localhost:3000/api/profile", "PATCH", {
        phone: "+393334445566",
      })
    );
    expect(conflictPhoneRes.status).toBe(409);

    // Conflitto email già in uso da clientB -> 409
    const conflictEmailRes = await patchProfile(
      makeJsonRequest("http://localhost:3000/api/profile", "PATCH", {
        email: clientB.email,
      })
    );
    expect(conflictEmailRes.status).toBe(409);

    // Accesso di clientA al profilo di clientB tramite /api/profile/[id] -> 403
    const forbiddenRes = await getProfileById(
      new Request(`http://localhost:3000/api/profile/${clientB.id}`),
      { params: Promise.resolve({ id: clientB.id }) }
    );
    expect(forbiddenRes.status).toBe(403);

    // Accesso e modifica di clientB da parte di admin tramite /api/profile/[id] -> 200
    await setSessionCookie(admin.id);
    const adminGetRes = await getProfileById(
      new Request(`http://localhost:3000/api/profile/${clientB.id}`),
      { params: Promise.resolve({ id: clientB.id }) }
    );
    expect(adminGetRes.status).toBe(200);

    const adminPatchRes = await patchProfileById(
      makeJsonRequest(
        `http://localhost:3000/api/profile/${clientB.id}`,
        "PATCH",
        { name: "Profilo Rivisto Admin" }
      ),
      { params: Promise.resolve({ id: clientB.id }) }
    );
    expect(adminPatchRes.status).toBe(200);
    const adminPatchJson = await adminPatchRes.json();
    expect(adminPatchJson.data.name).toBe("Profilo Rivisto Admin");
  });
});