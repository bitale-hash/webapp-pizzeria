//tests/integration/ops-menu-flow.test.ts
import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from "vitest";
import { prisma } from "../../src/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionUserId,
  hashPassword,
} from "../../src/lib/auth";
import { GET as getMenu } from "../../src/app/api/menu/route";
import {
  GET as getCronCleanup,
  POST as postCronCleanup,
  resetCronCleanupRateStore,
} from "../../src/app/api/cron/cleanup/route";
import {
  POST as calculateDistanceAi,
  resetDistanceStores,
} from "../../src/app/api/calculate-distance-ai/route";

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

const TEST_PREFIX = "int-ops-";

async function setSessionCookie(userId: string | null) {
  if (!userId) {
    cookieJar.delete(SESSION_COOKIE_NAME);
    return;
  }
  cookieJar.set(SESSION_COOKIE_NAME, signSessionUserId(userId));
}

describe("Integration Flow: Menu Aggregato, Cron Cleanup e Calcolo Distanza", () => {
  const createdUserIds: string[] = [];
  const createdCategoryIds: number[] = [];
  const createdIngredientIds: number[] = [];
  const createdProductIds: number[] = [];
  const createdOrderIds: string[] = [];

  let savedRetentionDaysSetting: { key: string; value: string } | null = null;
  let touchedRetentionDaysSetting = false;

  const originalCronSecret = process.env.CRON_SECRET;
  const originalFetch = globalThis.fetch;

  async function createTestUser(role: string) {
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const id = `${TEST_PREFIX}user-${unique}`;
    const user = await prisma.user.create({
      data: {
        id,
        name: `Ops ${role}`,
        email: `${id}@test.local`,
        passwordHash: hashPassword("OpsTestPass123!"),
        role,
        points: 0,
      },
    });
    createdUserIds.push(user.id);
    return user;
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    resetCronCleanupRateStore();
    resetDistanceStores();
    await setSessionCookie(null);
  });

  afterEach(async () => {
    process.env.CRON_SECRET = originalCronSecret;
    globalThis.fetch = originalFetch;
  });

  afterAll(async () => {
    process.env.CRON_SECRET = originalCronSecret;
    globalThis.fetch = originalFetch;
    await setSessionCookie(null);

    if (createdOrderIds.length > 0) {
      await prisma.order.deleteMany({
        where: { id: { in: createdOrderIds } },
      });
    }

    if (createdProductIds.length > 0) {
      await prisma.productIngredient.deleteMany({
        where: { productId: { in: createdProductIds } },
      });
      await prisma.product.deleteMany({
        where: { id: { in: createdProductIds } },
      });
    }

    if (createdIngredientIds.length > 0) {
      await prisma.ingredient.deleteMany({
        where: { id: { in: createdIngredientIds } },
      });
    }

    if (createdCategoryIds.length > 0) {
      await prisma.category.deleteMany({
        where: { id: { in: createdCategoryIds } },
      });
    }

    if (touchedRetentionDaysSetting) {
      if (savedRetentionDaysSetting) {
        await prisma.setting.upsert({
          where: { key: savedRetentionDaysSetting.key },
          update: { value: savedRetentionDaysSetting.value },
          create: {
            key: savedRetentionDaysSetting.key,
            value: savedRetentionDaysSetting.value,
          },
        });
      } else {
        await prisma.setting.deleteMany({
          where: { key: "completed_orders_retention_days" },
        });
      }
    }

    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }

    await prisma.$disconnect();
  });

  it("1. GET /api/menu verifica ruoli e restituisce categorie, prodotti e ingredienti", async () => {
    // Non autenticato -> 401
    expect((await getMenu()).status).toBe(401);

    // Ruolo non abilitato (es. corriere) -> 403
    const corriere = await createTestUser("corriere");
    await setSessionCookie(corriere.id);
    expect((await getMenu()).status).toBe(403);

    const stamp = `${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;
    const cat = await prisma.category.create({
      data: {
        name: `${TEST_PREFIX}Cat ${stamp}`,
        slug: `${TEST_PREFIX}cat-${stamp}`,
        hasIngredients: true,
      },
    });
    createdCategoryIds.push(cat.id);

    const ing = await prisma.ingredient.create({
      data: {
        name: `${TEST_PREFIX}Pomodoro ${stamp}`,
        price: 1.5,
        pricePerKg: 8,
        inStock: true,
      },
    });
    createdIngredientIds.push(ing.id);

    const prod = await prisma.product.create({
      data: {
        name: `${TEST_PREFIX}Marinara ${stamp}`,
        price: 7.5,
        categoryId: cat.id,
        ingredients: {
          create: [{ ingredientId: ing.id }],
        },
      },
    });
    createdProductIds.push(prod.id);

    const cliente = await createTestUser("cliente");
    await setSessionCookie(cliente.id);

    const res = await getMenu();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);

    const foundCat = json.data.find((c: { id: number }) => c.id === cat.id);
    expect(foundCat).toBeDefined();
    expect(
      foundCat.products.some(
        (p: { id: number; ingredients?: unknown[] }) =>
          p.id === prod.id && Array.isArray(p.ingredients) && p.ingredients.length === 1
      )
    ).toBe(true);
  });

  it("2. Cron cleanup (/api/cron/cleanup) valida CRON_SECRET e ripulisce solo ordini completed scaduti", async () => {
    const secret = "test-cron-secret-12345";
    process.env.CRON_SECRET = secret;

    // Senza header Authorization -> 401
    const unauthRes = await getCronCleanup(
      new Request("http://localhost:3000/api/cron/cleanup")
    );
    expect(unauthRes.status).toBe(401);

    // Con secret errato -> 401
    const badSecretRes = await postCronCleanup(
      new Request("http://localhost:3000/api/cron/cleanup", {
        method: "POST",
        headers: { Authorization: "Bearer wrong-secret" },
      })
    );
    expect(badSecretRes.status).toBe(401);

    // completed_orders_retention_days ha precedenza su completed_orders_retention_hours
    const retentionKey = "completed_orders_retention_days";
    if (!touchedRetentionDaysSetting) {
      const existingSetting = await prisma.setting.findUnique({
        where: { key: retentionKey },
        select: { key: true, value: true },
      });
      savedRetentionDaysSetting = existingSetting ?? null;
      touchedRetentionDaysSetting = true;
    }

    await prisma.setting.upsert({
      where: { key: retentionKey },
      update: { value: "0" },
      create: { key: retentionKey, value: "0" },
    });

    const stamp = `${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;
    const expiredCompletedId = `${TEST_PREFIX}ord-exp-${stamp}`;
    const recentCompletedId = `${TEST_PREFIX}ord-rec-${stamp}`;
    const expiredPendingId = `${TEST_PREFIX}ord-pend-${stamp}`;

    const nowMs = Date.now();
    await prisma.order.createMany({
      data: [
        {
          id: expiredCompletedId,
          customerName: "Ordine Scaduto Completato",
          pickupTime: "18:00",
          orderType: "counter",
          status: "completed",
          totalPrice: 12,
          createdAt: new Date(nowMs - 5 * 60 * 60 * 1000), // 5h fa (< cutoff)
        },
        {
          id: recentCompletedId,
          customerName: "Ordine Recente Completato",
          pickupTime: "20:00",
          orderType: "counter",
          status: "completed",
          totalPrice: 15,
          createdAt: new Date(nowMs + 60 * 60 * 1000), // +1h (> cutoff anche con retention 0)
        },
        {
          id: expiredPendingId,
          customerName: "Ordine Vecchio Ma Pending",
          pickupTime: "18:30",
          orderType: "counter",
          status: "pending",
          totalPrice: 20,
          createdAt: new Date(nowMs - 5 * 60 * 60 * 1000), // 5h fa ma non completed
        },
      ],
    });
    createdOrderIds.push(expiredCompletedId, recentCompletedId, expiredPendingId);

    const okRes = await getCronCleanup(
      new Request("http://localhost:3000/api/cron/cleanup", {
        headers: { Authorization: `Bearer ${secret}` },
      })
    );
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.success).toBe(true);
    expect(typeof okJson.deletedCount).toBe("number");

    const remaining = await prisma.order.findMany({
      where: {
        id: { in: [expiredCompletedId, recentCompletedId, expiredPendingId] },
      },
      select: { id: true },
    });
    const remainingIds = remaining.map((o) => o.id);
    expect(remainingIds).not.toContain(expiredCompletedId);
    expect(remainingIds).toContain(recentCompletedId);
    expect(remainingIds).toContain(expiredPendingId);
  });

  it("3. POST /api/calculate-distance-ai verifica ruoli, calcolo distanza e fallback", async () => {
    // Non autenticato -> 401
    expect(
      (
        await calculateDistanceAi(
          new Request("http://localhost:3000/api/calculate-distance-ai", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              origin: "Taviano LE",
              destination: "Gallipoli LE",
            }),
          })
        )
      ).status
    ).toBe(401);

    // Ruolo non autorizzato (pizzaiolo) -> 403
    const pizzaiolo = await createTestUser("pizzaiolo");
    await setSessionCookie(pizzaiolo.id);
    expect(
      (
        await calculateDistanceAi(
          new Request("http://localhost:3000/api/calculate-distance-ai", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              origin: "Taviano LE",
              destination: "Gallipoli LE",
            }),
          })
        )
      ).status
    ).toBe(403);

    const cliente = await createTestUser("cliente");
    await setSessionCookie(cliente.id);

    // Payload non valido -> 400
    const badRes = await calculateDistanceAi(
      new Request("http://localhost:3000/api/calculate-distance-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ origin: "A", destination: "" }),
      })
    );
    expect(badRes.status).toBe(400);

    // Mock Nominatim per coordinate Taviano (~40.025, 18.086) e Lecce (~40.351, 18.175)
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const urlStr = String(input);
      if (urlStr.includes("Taviano")) {
        return new Response(JSON.stringify([{ lat: "40.025", lon: "18.086" }]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify([{ lat: "40.351", lon: "18.175" }]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const okRes = await calculateDistanceAi(
      new Request("http://localhost:3000/api/calculate-distance-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: "Via Roma 1, Taviano",
          destination: "Via Trinchese 10, Lecce",
          maxKm: 10,
        }),
      })
    );
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.success).toBe(true);
    expect(typeof okJson.distance).toBe("number");
    expect(okJson.distance).toBeGreaterThan(30);
    expect(okJson.withinMaxDistance).toBe(false);

    // Fallback a 3.0 km se la geocodifica fallisce
    resetDistanceStores();
    globalThis.fetch = vi.fn(async () => {
      throw new Error("Network error");
    }) as typeof fetch;

    const fallbackRes = await calculateDistanceAi(
      new Request("http://localhost:3000/api/calculate-distance-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: "Indirizzo Fallback A",
          destination: "Indirizzo Fallback B",
          maxKm: 5,
        }),
      })
    );
    expect(fallbackRes.status).toBe(200);
    const fallbackJson = await fallbackRes.json();
    expect(fallbackJson.success).toBe(true);
    expect(fallbackJson.distance).toBe(3);
    expect(fallbackJson.withinMaxDistance).toBe(true);
  });
});