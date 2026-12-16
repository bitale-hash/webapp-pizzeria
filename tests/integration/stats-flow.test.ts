//tests/integration/stats-flow.test.ts
import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { prisma } from "../../src/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionUserId,
  hashPassword,
} from "../../src/lib/auth";
import { GET as getFinancialSummary } from "../../src/app/api/stats/financial-summary/route";
import { GET as getIngredientConsumption } from "../../src/app/api/stats/ingredient-consumption/route";
import { GET as getTopProducts } from "../../src/app/api/stats/top-products/route";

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

const TEST_PREFIX = "int-stats-";

async function setSessionCookie(userId: string | null) {
  if (!userId) {
    cookieJar.delete(SESSION_COOKIE_NAME);
    return;
  }
  cookieJar.set(SESSION_COOKIE_NAME, signSessionUserId(userId));
}

describe("Integration Flow: Statistiche Finanziarie, Consumo Ingredienti e Top Prodotti", () => {
  const createdUserIds: string[] = [];
  const createdDepartmentIds: number[] = [];
  const createdCategoryIds: number[] = [];
  const createdIngredientIds: number[] = [];
  const createdProductIds: number[] = [];
  const createdOrderIds: string[] = [];

  async function createTestUser(role: "admin" | "gestore" | "cliente") {
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const id = `${TEST_PREFIX}user-${unique}`;
    const user = await prisma.user.create({
      data: {
        id,
        name: `Stats ${role}`,
        email: `${id}@test.local`,
        passwordHash: hashPassword("StatsTestPass123!"),
        role,
        points: 0,
      },
    });
    createdUserIds.push(user.id);
    return user;
  }

  async function seedCatalogAndOrders() {
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;

    const dept = await prisma.productionDepartment.create({
      data: {
        name: `${TEST_PREFIX}Dept ${stamp}`,
        maxCapacity: 20,
        cycleTimeMinutes: 10,
        fixedTimeMinutes: 2,
      },
    });
    createdDepartmentIds.push(dept.id);

    const category = await prisma.category.create({
      data: {
        name: `${TEST_PREFIX}Cat ${stamp}`,
        slug: `${TEST_PREFIX}cat-${stamp}`,
        hasIngredients: true,
        departmentId: dept.id,
      },
    });
    createdCategoryIds.push(category.id);

    // Ingrediente base: 100g per porzione, 10 €/kg -> 2 porzioni = 200g = 2.00 €
    const baseIng = await prisma.ingredient.create({
      data: {
        name: `${TEST_PREFIX}Farina ${stamp}`,
        pricePerKg: 10,
        price: 1,
        inStock: true,
      },
    });
    createdIngredientIds.push(baseIng.id);

    // Ingrediente extra: 50g per porzione, 20 €/kg -> 2 porzioni extra = 100g = 2.00 €
    const extraIng = await prisma.ingredient.create({
      data: {
        name: `${TEST_PREFIX}MozzarellaExtra ${stamp}`,
        pricePerKg: 20,
        price: 1.5,
        inStock: true,
      },
    });
    createdIngredientIds.push(extraIng.id);

    await prisma.categoryIngredient.createMany({
      data: [
        {
          categoryId: category.id,
          ingredientId: baseIng.id,
          quantity: 100,
        },
        {
          categoryId: category.id,
          ingredientId: extraIng.id,
          quantity: 50,
        },
      ],
    });

    const prodMain = await prisma.product.create({
      data: {
        name: `${TEST_PREFIX}Margherita ${stamp}`,
        price: 10,
        categoryId: category.id,
      },
    });
    createdProductIds.push(prodMain.id);

    const prodSecond = await prisma.product.create({
      data: {
        name: `${TEST_PREFIX}Diavola ${stamp}`,
        price: 8,
        categoryId: category.id,
      },
    });
    createdProductIds.push(prodSecond.id);

    await prisma.productIngredient.create({
      data: {
        productId: prodMain.id,
        ingredientId: baseIng.id,
      },
    });

    // 2 * 10 + 1000 * 8 = 8020
    const completedOrderId = `${TEST_PREFIX}ord-done-${stamp}`;
    await prisma.order.create({
      data: {
        id: completedOrderId,
        customerName: "Cliente Completato",
        pickupTime: "20:00",
        orderType: "counter",
        status: "completed",
        totalPrice: 8020,
        items: {
          create: [
            {
              productId: prodMain.id,
              categoryId: category.id,
              quantity: 2,
              quantityPaid: 2,
              unitPrice: 10,
              selectedExtras: extraIng.name,
            },
            {
              productId: prodSecond.id,
              categoryId: category.id,
              quantity: 1000,
              quantityPaid: 1000,
              unitPrice: 8,
              selectedExtras: "",
            },
          ],
        },
      },
    });
    createdOrderIds.push(completedOrderId);

    // Ordine NON completato (pending): non deve rientrare nelle statistiche
    const pendingOrderId = `${TEST_PREFIX}ord-pending-${stamp}`;
    await prisma.order.create({
      data: {
        id: pendingOrderId,
        customerName: "Cliente In Attesa",
        pickupTime: "20:30",
        orderType: "counter",
        status: "pending",
        totalPrice: 50,
        items: {
          create: [
            {
              productId: prodMain.id,
              categoryId: category.id,
              quantity: 5,
              quantityPaid: 5,
              unitPrice: 10,
              selectedExtras: "",
            },
          ],
        },
      },
    });
    createdOrderIds.push(pendingOrderId);

    return {
      baseIng,
      extraIng,
      prodMain,
      prodSecond,
    };
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    await setSessionCookie(null);
  });

  afterAll(async () => {
    await setSessionCookie(null);

    if (createdOrderIds.length > 0) {
      await prisma.orderItem.deleteMany({
        where: { orderId: { in: createdOrderIds } },
      });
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

    if (createdCategoryIds.length > 0 || createdIngredientIds.length > 0) {
      await prisma.categoryIngredient.deleteMany({
        where: {
          OR: [
            ...(createdCategoryIds.length > 0
              ? [{ categoryId: { in: createdCategoryIds } }]
              : []),
            ...(createdIngredientIds.length > 0
              ? [{ ingredientId: { in: createdIngredientIds } }]
              : []),
          ],
        },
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

    if (createdDepartmentIds.length > 0) {
      await prisma.productionDepartment.deleteMany({
        where: { id: { in: createdDepartmentIds } },
      });
    }

    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }

    await prisma.$disconnect();
  });

  it("1. Controllo ruoli e validazione parametro period sulle route /api/stats/*", async () => {
    const client = await createTestUser("cliente");
    const gestore = await createTestUser("gestore");
    const admin = await createTestUser("admin");

    await setSessionCookie(client.id);
    expect(
      (
        await getFinancialSummary(
          new Request("http://localhost:3000/api/stats/financial-summary")
        )
      ).status
    ).toBe(403);
    expect(
      (
        await getIngredientConsumption(
          new Request("http://localhost:3000/api/stats/ingredient-consumption")
        )
      ).status
    ).toBe(403);
    expect(
      (
        await getTopProducts(
          new Request("http://localhost:3000/api/stats/top-products")
        )
      ).status
    ).toBe(403);

    // Gestore può leggere ingredient-consumption, ma non financial-summary o top-products
    await setSessionCookie(gestore.id);
    expect(
      (
        await getIngredientConsumption(
          new Request("http://localhost:3000/api/stats/ingredient-consumption")
        )
      ).status
    ).toBe(200);
    expect(
      (
        await getFinancialSummary(
          new Request("http://localhost:3000/api/stats/financial-summary")
        )
      ).status
    ).toBe(403);
    expect(
      (
        await getTopProducts(
          new Request("http://localhost:3000/api/stats/top-products")
        )
      ).status
    ).toBe(403);

    // Admin su period non valido -> 400
    await setSessionCookie(admin.id);
    const invalidRes = await getFinancialSummary(
      new Request(
        "http://localhost:3000/api/stats/financial-summary?period=invalid"
      )
    );
    expect(invalidRes.status).toBe(400);
  });

  it("2. Financial summary, ingredient consumption e top products calcolano metriche da ordini completed", async () => {
    const admin = await createTestUser("admin");
    await setSessionCookie(admin.id);

    const { baseIng, extraIng, prodMain, prodSecond } =
      await seedCatalogAndOrders();

    // Financial summary
    const finRes = await getFinancialSummary(
      new Request(
        "http://localhost:3000/api/stats/financial-summary?period=1month"
      )
    );
    expect(finRes.status).toBe(200);
    const finJson = await finRes.json();
    expect(finJson.success).toBe(true);
    expect(finJson.summary.totalRevenue).toBeGreaterThanOrEqual(8020);
    expect(finJson.summary.totalEstimatedCost).toBeGreaterThanOrEqual(4);
    expect(finJson.summary.netProfit).toBeCloseTo(
      Number(
        (
          finJson.summary.totalRevenue - finJson.summary.totalEstimatedCost
        ).toFixed(2)
      ),
      2
    );

    // Ingredient consumption
    const ingRes = await getIngredientConsumption(
      new Request(
        "http://localhost:3000/api/stats/ingredient-consumption?period=1month"
      )
    );
    expect(ingRes.status).toBe(200);
    const ingJson = await ingRes.json();
    expect(ingJson.success).toBe(true);

    const baseRow = ingJson.consumptions.find(
      (r: { ingredient_id: number }) => r.ingredient_id === baseIng.id
    );
    const extraRow = ingJson.consumptions.find(
      (r: { ingredient_id: number }) => r.ingredient_id === extraIng.id
    );
    expect(Number(baseRow?.totale_grammi_consumati)).toBe(200);
    expect(Number(extraRow?.totale_grammi_consumati)).toBe(100);

    // Top products
    const topRes = await getTopProducts(
      new Request(
        "http://localhost:3000/api/stats/top-products?period=1month"
      )
    );
    expect(topRes.status).toBe(200);
    const topJson = await topRes.json();
    expect(topJson.success).toBe(true);

    const mainStat = topJson.products.find(
      (p: { id: number }) => p.id === prodMain.id
    );
    const secondStat = topJson.products.find(
      (p: { id: number }) => p.id === prodSecond.id
    );
    expect(mainStat?.totalSold).toBe(2);
    expect(mainStat?.totalRevenue).toBe(20);
    expect(secondStat?.totalSold).toBe(1000);
    expect(secondStat?.totalRevenue).toBe(8000);
  });
});