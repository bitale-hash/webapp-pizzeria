//tests/integration/orders-flow.test.ts
import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { prisma } from "../../src/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionUserId,
  hashPassword,
} from "../../src/lib/auth";
import {
  GET as getOrders,
  POST as createOrder,
} from "../../src/app/api/orders/route";
import { PATCH as patchOrderById } from "../../src/app/api/orders/[id]/route";
import { PATCH as payOrder } from "../../src/app/api/orders/pay/route";
import {
  POST as delayAllOrders,
  resetOrdersDelayAllRateStore,
} from "../../src/app/api/orders/delay-all/route";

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

const TEST_PREFIX = "INT-FLOW-";
const TEST_USER_PREFIX = "int-flow-user-";
const TEST_COUPON_PREFIX = "INTFLOW";

function getTodayRomeDayKey(): string {
  const weekday = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Rome",
    weekday: "long",
  })
    .format(new Date())
    .toLowerCase();
  return `schedule_${weekday}`;
}

function getTodayRomeDateStr(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function getValidRomePickupTime(offsetMinutes = 30): string {
  const now = new Date(Date.now() + offsetMinutes * 60 * 1000);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Rome",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hour = parts.find((p) => p.type === "hour")?.value ?? "20";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${hour}:${minute}`;
}

function addMinutesToHhMm(hhmm: string, minutesToAdd: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  const total = (((h * 60 + m + minutesToAdd) % (24 * 60)) + 24 * 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

async function setSessionCookie(userId: string | null) {
  if (!userId) {
    cookieJar.delete(SESSION_COOKIE_NAME);
    return;
  }
  cookieJar.set(SESSION_COOKIE_NAME, signSessionUserId(userId));
}

function makeJsonRequest(url: string, method: "POST" | "PATCH", body: unknown) {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Integration Flow: Ordini, Totali, Coupon, Pagamenti e Delay-All", () => {
  const createdOrderIds: string[] = [];
  const createdUserIds: string[] = [];
  const createdCouponCodes: string[] = [];
  const createdCouponTemplateIds: string[] = [];
  let testProductId: number | null = null;
  let createdCategoryId: number | null = null;

  async function ensureOpenScheduleToday() {
    const dayKey = getTodayRomeDayKey();
    const dateStr = getTodayRomeDateStr();

    await prisma.calendar_exception.deleteMany({
      where: { date: dateStr },
    });

    await prisma.setting.upsert({
      where: { key: dayKey },
      update: {
        value: JSON.stringify({
          isClosed: false,
          hasLunch: true,
          lunchOpen: "00:00",
          lunchClose: "23:59",
          hasDinner: true,
          dinnerOpen: "00:00",
          dinnerClose: "23:59",
        }),
      },
      create: {
        key: dayKey,
        value: JSON.stringify({
          isClosed: false,
          hasLunch: true,
          lunchOpen: "00:00",
          lunchClose: "23:59",
          hasDinner: true,
          dinnerOpen: "00:00",
          dinnerClose: "23:59",
        }),
      },
    });

    await prisma.setting.upsert({
      where: { key: "order_types_config" },
      update: {
        value: JSON.stringify({
          tableServiceFee: 2.0,
          deliveryFee: 3.0,
          minDeliveryOrder: 10.0,
          totalTables: 20,
        }),
      },
      create: {
        key: "order_types_config",
        value: JSON.stringify({
          tableServiceFee: 2.0,
          deliveryFee: 3.0,
          minDeliveryOrder: 10.0,
          totalTables: 20,
        }),
      },
    });

    await prisma.setting.upsert({
      where: { key: "points_per_euro" },
      update: { value: "10" },
      create: { key: "points_per_euro", value: "10" },
    });
  }

  async function createTestUser(
    role: "cliente" | "gestore" | "cameriere" | "pizzaiolo" | "admin",
    points = 0
  ) {
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const id = `${TEST_USER_PREFIX}${unique}`;
    const user = await prisma.user.create({
      data: {
        id,
        name: `Test ${role}`,
        email: `${id}@test.local`,
        passwordHash: hashPassword("IntegrationTestPass123!"),
        role,
        points,
      },
    });
    createdUserIds.push(user.id);
    return user;
  }

  async function ensureTestProduct() {
    if (testProductId) return testProductId;
    const cat = await prisma.category.create({
      data: {
        name: `Categoria Test ${Date.now()}`,
        slug: `cat-test-${Date.now()}`,
        hasIngredients: false,
      },
    });
    createdCategoryId = cat.id;

    const prod = await prisma.product.create({
      data: {
        name: `Margherita Test ${Date.now()}`,
        description: "Pizza per test di integrazione",
        price: 8,
        categoryId: cat.id,
      },
    });
    testProductId = prod.id;
    return prod.id;
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    resetOrdersDelayAllRateStore();
    await ensureOpenScheduleToday();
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
    if (createdCouponCodes.length > 0) {
      await prisma.userCoupon.deleteMany({
        where: { code: { in: createdCouponCodes } },
      });
    }
    if (createdCouponTemplateIds.length > 0) {
      await prisma.couponTemplate.deleteMany({
        where: { id: { in: createdCouponTemplateIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    if (testProductId) {
      await prisma.product.deleteMany({ where: { id: testProductId } });
    }
    if (createdCategoryId) {
      await prisma.category.deleteMany({ where: { id: createdCategoryId } });
    }
    await prisma.$disconnect();
  });

  it("crea ordine al tavolo con coperto, registra pagamento parziale e poi saldo con assegnazione punti", async () => {
    const productId = await ensureTestProduct();
    const client = await createTestUser("cliente", 20);
    const cashier = await createTestUser("gestore");

    await setSessionCookie(client.id);
    const orderId = `${TEST_PREFIX}TABLE-${Date.now()}`;
    createdOrderIds.push(orderId);

    // 2x pizza (8€ cad = 16€) + 2 coperti (2€ cad = 4€) => totale 20€
    const createRes = await createOrder(
      makeJsonRequest("http://localhost:3000/api/orders", "POST", {
        id: orderId,
        customerName: "Cliente Tavolo",
        pickupTime: getValidRomePickupTime(30),
        orderType: "table",
        tableNumber: 4,
        covers: 2,
        items: [{ productId, quantity: 2 }],
      })
    );

    expect(createRes.status).toBe(200);
    const createdJson = await createRes.json();
    expect(createdJson.success).toBe(true);
    expect(Number(createdJson.order.totalPrice)).toBe(20);
    expect(createdJson.order.covers).toBe(2);

    // Lettura lista ordini come gestore
    await setSessionCookie(cashier.id);
    const listRes = await getOrders();
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    const foundOrder = listJson.orders.find(
      (o: { id: string }) => o.id === orderId
    );
    expect(foundOrder).toBeDefined();
    expect(foundOrder.totalPrice).toBe(20);

    const pizzaItem = foundOrder.items.find(
      (i: { productId: number | null }) => i.productId === productId
    );
    const coverItem = foundOrder.items.find(
      (i: { notes: string | null }) => i.notes === "Coperto"
    );
    expect(pizzaItem).toBeDefined();
    expect(coverItem).toBeDefined();

    // Imposta quantityPaid = 0 sulla pizza per simulare una quota ancora da saldare
    await prisma.orderItem.update({
      where: { id: pizzaItem.id },
      data: { quantityPaid: 0 },
    });

    // Pagamento parziale (1 pizza su 2) -> ordine non ancora completato
    const partialPayRes = await payOrder(
      makeJsonRequest("http://localhost:3000/api/orders/pay", "PATCH", {
        orderId,
        itemsToPay: [{ orderItemId: pizzaItem.id, quantityToPay: 1 }],
      })
    );
    expect(partialPayRes.status).toBe(200);
    const partialJson = await partialPayRes.json();
    expect(partialJson.isFullyPaid).toBe(false);
    expect(partialJson.pointsEarned).toBe(0);

    // Saldo restante (la 2ª pizza) -> ordine completato e 200 punti assegnati (20€ * 10 pt/€)
    const fullPayRes = await payOrder(
      makeJsonRequest("http://localhost:3000/api/orders/pay", "PATCH", {
        orderId,
        itemsToPay: [{ orderItemId: pizzaItem.id, quantityToPay: 1 }],
      })
    );
    expect(fullPayRes.status).toBe(200);
    const fullJson = await fullPayRes.json();
    expect(fullJson.isFullyPaid).toBe(true);
    expect(fullJson.pointsEarned).toBe(200);

    const updatedOrder = await prisma.order.findUnique({
      where: { id: orderId },
    });
    expect(updatedOrder?.status).toBe("completed");
    expect(updatedOrder?.pointsAwarded).toBe(true);

    const updatedClient = await prisma.user.findUnique({
      where: { id: client.id },
    });
    expect(updatedClient?.points).toBe(220);
  });

  it("applica spese di consegna e coupon valido in transazione, segnando il coupon come usato", async () => {
    const productId = await ensureTestProduct();
    const client = await createTestUser("cliente");
    const couponCode = `${TEST_COUPON_PREFIX}${Date.now()}`;
    createdCouponCodes.push(couponCode);

    const template = await prisma.couponTemplate.create({
      data: {
        title: "Coupon Test Consegna",
        source: "PROMO",
        discountAmount: 4,
        minOrderAmount: 10,
        pointsCost: 0,
        validityDays: 7,
      },
    });
    createdCouponTemplateIds.push(template.id);

    await prisma.userCoupon.create({
      data: {
        userId: client.id,
        couponTemplateId: template.id,
        code: couponCode,
        discountAmount: 4,
        minOrderAmount: 10,
        expiresAt: new Date(Date.now() + 86400000),
      },
    });

    await setSessionCookie(client.id);
    const orderId = `${TEST_PREFIX}DEL-${Date.now()}`;
    createdOrderIds.push(orderId);

    // 2x pizza (16€) + consegna (3€) = 19€ - coupon (4€) = 15€
    const res = await createOrder(
      makeJsonRequest("http://localhost:3000/api/orders", "POST", {
        id: orderId,
        customerName: "Cliente Consegna",
        pickupTime: getValidRomePickupTime(30),
        orderType: "delivery",
        deliveryAddress: "Via Roma 10, Taviano",
        couponCode: couponCode.toLowerCase(),
        items: [{ productId, quantity: 2 }],
      })
    );

    if (res.status !== 200) {
      const errBody = await res.clone().json().catch(() => null);
      console.error("Dettaglio errore POST /api/orders (coupon):", res.status, errBody);
    }

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(Number(json.order.totalPrice)).toBe(15);
    expect(Number(json.order.discountApplied)).toBe(4);

    const usedCoupon = await prisma.userCoupon.findFirst({
      where: { code: couponCode },
    });
    expect(usedCoupon?.usedAt).not.toBeNull();
    expect(usedCoupon?.usedOrderId).toBe(orderId);

    // Riutilizzare lo stesso coupon deve fallire con 400
    const secondOrderId = `${TEST_PREFIX}DEL-DUP-${Date.now()}`;
    createdOrderIds.push(secondOrderId);

    const retryRes = await createOrder(
      makeJsonRequest("http://localhost:3000/api/orders", "POST", {
        id: secondOrderId,
        customerName: "Cliente Consegna",
        pickupTime: getValidRomePickupTime(45),
        orderType: "delivery",
        deliveryAddress: "Via Roma 10, Taviano",
        couponCode,
        items: [{ productId, quantity: 2 }],
      })
    );

    expect(retryRes.status).toBe(400);
  });

  it("posticipa solo gli ordini attivi tramite POST /api/orders/delay-all e assegna punti su PATCH /api/orders/[id]", async () => {
    const productId = await ensureTestProduct();
    const client = await createTestUser("cliente", 0);
    const pizzaiolo = await createTestUser("pizzaiolo");
    const manager = await createTestUser("gestore");

    await setSessionCookie(client.id);
    const activeOrderId = `${TEST_PREFIX}ACT-${Date.now()}`;
    const doneOrderId = `${TEST_PREFIX}DONE-${Date.now()}`;
    createdOrderIds.push(activeOrderId, doneOrderId);

    const activePickupTime = getValidRomePickupTime(30);
    const donePickupTime = getValidRomePickupTime(45);

    await createOrder(
      makeJsonRequest("http://localhost:3000/api/orders", "POST", {
        id: activeOrderId,
        customerName: "Ordine Attivo",
        pickupTime: activePickupTime,
        orderType: "counter",
        items: [{ productId, quantity: 1 }],
      })
    );

    await createOrder(
      makeJsonRequest("http://localhost:3000/api/orders", "POST", {
        id: doneOrderId,
        customerName: "Ordine Pronto",
        pickupTime: donePickupTime,
        orderType: "counter",
        items: [{ productId, quantity: 1 }],
      })
    );

    await prisma.order.update({
      where: { id: doneOrderId },
      data: { status: "ready" },
    });

    // Delay-all di 15 minuti come pizzaiolo
    await setSessionCookie(pizzaiolo.id);
    const delayRes = await delayAllOrders(
      makeJsonRequest("http://localhost:3000/api/orders/delay-all", "POST", {
        minutes: 15,
      })
    );
    expect(delayRes.status).toBe(200);

    const updatedActive = await prisma.order.findUnique({
      where: { id: activeOrderId },
    });
    const updatedReady = await prisma.order.findUnique({
      where: { id: doneOrderId },
    });
    expect(updatedActive?.pickupTime).toBe(addMinutesToHhMm(activePickupTime, 15));
    expect(updatedReady?.pickupTime).toBe(donePickupTime);

    // Completamento ordine attivo via PATCH /api/orders/[id]
    await setSessionCookie(manager.id);
    const completeRes = await patchOrderById(
      makeJsonRequest(
        `http://localhost:3000/api/orders/${encodeURIComponent(activeOrderId)}`,
        "PATCH",
        { status: "completed" }
      ),
      { params: Promise.resolve({ id: activeOrderId }) }
    );
    expect(completeRes.status).toBe(200);
    const completeJson = await completeRes.json();
    expect(completeJson.pointsEarned).toBe(80); // 8€ * 10 pt/€

    const refreshedClient = await prisma.user.findUnique({
      where: { id: client.id },
    });
    expect(refreshedClient?.points).toBe(80);
  });
});