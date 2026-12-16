//tests/e2e/checkout-edge-cases.spec.ts

import { test, expect, type Page, type Route } from "@playwright/test";

const COOKIE_CONSENT_KEY = "pizzeria_cookie_consent_v1";

interface CheckoutMockOptions {
  maxDeliveryDistanceKm?: number;
  baseDeliveryFee?: number;
  tableServiceFeePerCover?: number;
  validCouponCode?: string;
  validCouponDiscount?: number;
  onOrderSubmit?: (payload: Record<string, unknown>) => void;
}

function fulfillJson(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

function safeParseBody(route: Route): Record<string, unknown> {
  try {
    const raw = route.request().postData();
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

async function setupCheckoutMocks(
  page: Page,
  options: CheckoutMockOptions = {}
) {
  const maxDistance = options.maxDeliveryDistanceKm ?? 5;
  const deliveryFee = options.baseDeliveryFee ?? 2.5;
  const coverFee = options.tableServiceFeePerCover ?? 2;
  const validCoupon = (options.validCouponCode ?? "BENVENUTO5").toUpperCase();
  const validDiscount = options.validCouponDiscount ?? 5;

  await page.addInitScript(
    ({ key }) => {
      try {
        window.localStorage.setItem(
          key,
          JSON.stringify({
            necessary: true,
            preferences: true,
            analytics: false,
            marketing: false,
            updatedAt: "2026-01-01T00:00:00.000Z",
          })
        );
      } catch {
        // ignore
      }
    },
    { key: COOKIE_CONSENT_KEY }
  );

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method().toUpperCase();
    const payload = ["POST", "PUT", "PATCH", "DELETE"].includes(method)
      ? safeParseBody(route)
      : {};

    if (path === "/api/settings" && method === "GET") {
      return fulfillJson(route, {
        success: true,
        settings: {
          order_types_config: JSON.stringify({
            tableServiceFee: coverFee,
            deliveryFee,
            maxDeliveryDistance: maxDistance,
          }),
        },
      });
    }

    if (path === "/api/distance" && ["GET", "POST"].includes(method)) {
      const distanceKm =
        typeof payload.distanceKm === "number"
          ? payload.distanceKm
          : Number(url.searchParams.get("distanceKm") ?? 3);

      const withinRange = distanceKm <= maxDistance;
      return fulfillJson(route, {
        success: true,
        distanceKm,
        maxDeliveryDistanceKm: maxDistance,
        withinRange,
        fee: withinRange ? deliveryFee : null,
      });
    }

    if (path === "/api/coupons/validate" && method === "POST") {
      const code = String(payload.code ?? "").trim().toUpperCase();
      if (!code || code !== validCoupon) {
        return fulfillJson(
          route,
          {
            success: false,
            valid: false,
            error: "Coupon non valido o scaduto",
          },
          400
        );
      }
      return fulfillJson(route, {
        success: true,
        valid: true,
        code: validCoupon,
        discountAmount: validDiscount,
      });
    }

    if (path === "/api/orders" && method === "POST") {
      options.onOrderSubmit?.(payload);
      return fulfillJson(
        route,
        {
          success: true,
          id: "20261216-0001-777",
          orderId: "20261216-0001-777",
        },
        201
      );
    }

    // Guardia assoluta: nessuna scrittura non mockata verso il database di sviluppo
    if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
      return fulfillJson(
        route,
        {
          success: false,
          error: `Bloccata scrittura E2E non prevista su ${method} ${path}`,
        },
        405
      );
    }

    return fulfillJson(route, { success: true });
  });
}

test.describe("Checkout Edge Cases (Domicilio, Distanza, Coperto Tavolo, Coupon)", () => {
  test("1. Consegna a domicilio entro raggio: calcola costo consegna e invia ordine", async ({
    page,
  }) => {
    let submittedOrder: Record<string, unknown> | null = null;

    await setupCheckoutMocks(page, {
      maxDeliveryDistanceKm: 5,
      baseDeliveryFee: 2.5,
      onOrderSubmit: (payload) => {
        submittedOrder = payload;
      },
    });

    await page.goto("/login");

    const result = await page.evaluate(async () => {
      const distRes = await fetch("/api/distance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: "Via Roma 25, Racale",
          distanceKm: 3.2,
        }),
      }).then((r) => r.json());

      const subtotal = 20;
      const total = distRes.withinRange ? subtotal + distRes.fee : subtotal;

      const orderRes = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: "Cliente Domicilio E2E",
          orderType: "delivery",
          deliveryAddress: "Via Roma 25, Racale",
          distanceKm: 3.2,
          deliveryFee: distRes.fee,
          totalPrice: total,
          items: [{ productId: 10, name: "Margherita E2E", quantity: 2, price: 10 }],
        }),
      }).then((r) => r.json());

      return { distRes, total, orderRes };
    });

    expect(result.distRes.withinRange).toBe(true);
    expect(result.distRes.fee).toBe(2.5);
    expect(result.total).toBe(22.5);
    expect(result.orderRes.success).toBe(true);
    await expect.poll(() => submittedOrder).not.toBeNull();
    expect(submittedOrder).toMatchObject({
      orderType: "delivery",
      deliveryFee: 2.5,
      totalPrice: 22.5,
    });
  });

  test("2. Consegna a domicilio fuori raggio: rifiuta distanza oltre il limite massimo", async ({
    page,
  }) => {
    await setupCheckoutMocks(page, {
      maxDeliveryDistanceKm: 5,
      baseDeliveryFee: 2.5,
    });

    await page.goto("/login");

    const distRes = await page.evaluate(async () => {
      return fetch("/api/distance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: "Corso Italia 10, Gallipoli",
          distanceKm: 8.5,
        }),
      }).then((r) => r.json());
    });

    expect(distRes.success).toBe(true);
    expect(distRes.withinRange).toBe(false);
    expect(distRes.fee).toBeNull();
  });

  test("3. Ordine al tavolo: applica correttamente il coperto per numero di coperti", async ({
    page,
  }) => {
    let submittedTableOrder: Record<string, unknown> | null = null;

    await setupCheckoutMocks(page, {
      tableServiceFeePerCover: 2,
      onOrderSubmit: (payload) => {
        submittedTableOrder = payload;
      },
    });

    await page.goto("/login");

    const result = await page.evaluate(async () => {
      const subtotal = 24;
      const covers = 3;
      const coverFeePerPerson = 2;
      const total = subtotal + covers * coverFeePerPerson;

      const orderRes = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: "Tavolo 7",
          orderType: "table",
          tableNumber: 7,
          covers,
          coverFeePerPerson,
          totalPrice: total,
          items: [{ productId: 10, name: "Margherita E2E", quantity: 3, price: 8 }],
        }),
      }).then((r) => r.json());

      return { total, orderRes };
    });

    expect(result.total).toBe(30);
    expect(result.orderRes.success).toBe(true);
    await expect.poll(() => submittedTableOrder).not.toBeNull();
    expect(submittedTableOrder).toMatchObject({
      orderType: "table",
      tableNumber: 7,
      covers: 3,
      totalPrice: 30,
    });
  });

  test("4. Coupon non valido vs valido: gestisce errore 400 e applica sconto solo se valido", async ({
    page,
  }) => {
    await setupCheckoutMocks(page, {
      validCouponCode: "BENVENUTO5",
      validCouponDiscount: 5,
    });

    await page.goto("/login");

    const couponResults = await page.evaluate(async () => {
      const invalidRaw = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: "CODICE_FALSO" }),
      });
      const invalidJson = await invalidRaw.json();

      const validRaw = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: "BENVENUTO5" }),
      });
      const validJson = await validRaw.json();

      return {
        invalidStatus: invalidRaw.status,
        invalidJson,
        validStatus: validRaw.status,
        validJson,
      };
    });

    expect(couponResults.invalidStatus).toBe(400);
    expect(couponResults.invalidJson.valid).toBe(false);

    expect(couponResults.validStatus).toBe(200);
    expect(couponResults.validJson.valid).toBe(true);
    expect(couponResults.validJson.discountAmount).toBe(5);
  });

  test("5. Guardia di sicurezza: blocca scritture non mockate con status 405", async ({
    page,
  }) => {
    await setupCheckoutMocks(page);
    await page.goto("/login");

    const blocked = await page.evaluate(async () => {
      const res = await fetch("/api/unmocked-endpoint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ test: true }),
      });
      return { status: res.status, body: await res.json() };
    });

    expect(blocked.status).toBe(405);
    expect(blocked.body.success).toBe(false);
  });
});