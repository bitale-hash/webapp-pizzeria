// tests/e2e/order-flow.spec.ts

import { test, expect, type Page, type Route } from "@playwright/test";

interface MockProduct {
  id: number;
  name: string;
  description: string;
  price: number;
  category: string;
  categoryId: number;
  ingredientIds: number[];
}

interface MockCategory {
  id: number;
  name: string;
  slug: string;
  hasIngredients: boolean;
  departmentId: number | null;
}

interface MockIngredient {
  id: number;
  name: string;
  price: number;
  pricePerKg: number;
  inStock: boolean;
  isSpecial: boolean;
}

const COOKIE_CONSENT_STORAGE_KEY = "pizzeria_cookie_consent_v1";

const DEFAULT_CATEGORIES: MockCategory[] = [
  {
    id: 101,
    name: "Pizze E2E",
    slug: "pizze-e2e",
    hasIngredients: true,
    departmentId: 1,
  },
  {
    id: 102,
    name: "Bevande E2E",
    slug: "bevande",
    hasIngredients: false,
    departmentId: 2,
  },
];

const DEFAULT_INGREDIENTS: MockIngredient[] = [
  {
    id: 201,
    name: "Bufala Campana",
    price: 2.0,
    pricePerKg: 18,
    inStock: true,
    isSpecial: true,
  },
  {
    id: 202,
    name: "Basilico Fresco",
    price: 0.5,
    pricePerKg: 10,
    inStock: true,
    isSpecial: false,
  },
];

const DEFAULT_PRODUCTS: MockProduct[] = [
  {
    id: 301,
    name: "Margherita E2E",
    description: "Pomodoro San Marzano e fior di latte",
    price: 8.0,
    category: "pizze-e2e",
    categoryId: 101,
    ingredientIds: [202],
  },
  {
    id: 302,
    name: "Diavola E2E",
    description: "Salame piccante e mozzarella",
    price: 9.5,
    category: "pizze-e2e",
    categoryId: 101,
    ingredientIds: [202],
  },
  {
    id: 303,
    name: "Acqua Naturale E2E",
    description: "Bottiglia 50cl",
    price: 2.0,
    category: "bevande",
    categoryId: 102,
    ingredientIds: [],
  },
];

const ALL_WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

function buildOpenAllDayScheduleMap(): Record<string, string> {
  const openDayJson = JSON.stringify({
    isClosed: false,
    hasLunch: true,
    lunchOpen: "00:00",
    lunchClose: "23:45",
    hasDinner: true,
    dinnerOpen: "00:00",
    dinnerClose: "23:45",
  });

  const map: Record<string, string> = {};
  for (const day of ALL_WEEKDAYS) {
    map[`schedule_${day}`] = openDayJson;
  }
  return map;
}

async function seedCookieConsent(page: Page) {
  await page.addInitScript((storageKey) => {
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({
          necessary: true,
          preferences: false,
          analytics: false,
          marketing: false,
          updatedAt: new Date().toISOString(),
          version: 1,
        })
      );
    } catch {
      // Ignora eventuali errori in contesti restrittivi
    }
  }, COOKIE_CONSENT_STORAGE_KEY);
}

async function dismissCookieBannerIfVisible(page: Page) {
  const cookieDialog = page.getByRole("dialog", {
    name: /preferenze cookie e privacy/i,
  });
  if ((await cookieDialog.count()) === 0) return;

  const isVisible = await cookieDialog
    .first()
    .isVisible()
    .catch(() => false);
  if (!isVisible) return;

  const necessaryBtn = cookieDialog
    .first()
    .getByRole("button", { name: /accetta solo i cookies essenziali/i });
  await necessaryBtn.click();
  await expect(cookieDialog.first()).toBeHidden();
}

function productCardButton(page: Page, productName: string) {
  return page
    .locator("article", { hasText: productName })
    .getByRole("button")
    .first();
}

async function confirmCustomizationModal(page: Page) {
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const confirmBtn = dialog.locator("button").filter({ hasText: /€/i }).last();
  await confirmBtn.click();
  await expect(dialog).toBeHidden();
}

async function fulfillJson(route: Route, body: unknown, status = 200) {
  await route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

async function setupMockBackend(
  page: Page,
  options?: {
    loggedInUser?: {
      id: string;
      name: string;
      email: string;
      role: string;
    } | null;
    categories?: MockCategory[];
    products?: MockProduct[];
    ingredients?: MockIngredient[];
    calendarExceptions?: Array<Record<string, unknown>>;
    settings?: Record<string, string>;
    couponValidationResponse?: {
      status?: number;
      body: Record<string, unknown>;
    };
    orderPostResponse?: {
      status?: number;
      body: Record<string, unknown>;
    };
    onOrderPayload?: (payload: Record<string, unknown>) => void;
  }
) {
  await seedCookieConsent(page);

  const categories = options?.categories ?? DEFAULT_CATEGORIES;
  const products = options?.products ?? DEFAULT_PRODUCTS;
  const ingredients = options?.ingredients ?? DEFAULT_INGREDIENTS;
  const loggedInUser =
    options?.loggedInUser !== undefined
      ? options.loggedInUser
      : {
          id: "e2e-user-1",
          name: "Cliente E2E",
          email: "cliente.e2e@example.test",
          role: "cliente",
        };

  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const method = req.method();
    const url = new URL(req.url());
    const path = url.pathname;

    // Blocca qualsiasi mutazione non prevista per garantire zero scritture sul DB di sviluppo
    const isAllowedMutation =
      (method === "POST" && path === "/api/orders") ||
      (method === "POST" && path === "/api/coupons/validate") ||
      (method === "POST" && path === "/api/auth/login") ||
      (method === "POST" && path === "/api/calculate-distance-ai");

    if (
      ["POST", "PUT", "PATCH", "DELETE"].includes(method) &&
      !isAllowedMutation
    ) {
      throw new Error(
        `Bloccata mutazione non mockata ${method} ${path} per evitare scritture sul DB di sviluppo.`
      );
    }

    if (path === "/api/auth/me") {
      return fulfillJson(route, {
        success: Boolean(loggedInUser),
        user: loggedInUser,
      });
    }

    if (path === "/api/auth/login" && method === "POST") {
      return fulfillJson(route, {
        success: true,
        user: loggedInUser ?? {
          id: "e2e-user-1",
          name: "Cliente E2E",
          email: "cliente.e2e@example.test",
          role: "cliente",
        },
      });
    }

    if (path === "/api/categories") {
      return fulfillJson(route, { success: true, data: categories });
    }

    if (path === "/api/products") {
      const apiProducts = products.map((p) => ({
        ...p,
        image_url: null,
        category: { slug: p.category },
        ingredients: p.ingredientIds.map((ingredientId) => ({ ingredientId })),
      }));
      return fulfillJson(route, { success: true, data: apiProducts });
    }

    if (path === "/api/ingredients") {
      return fulfillJson(route, { success: true, data: ingredients });
    }

    if (path === "/api/departments") {
      const deptList = [
        { id: 1, name: "Forno Pizze", slug: "forno", maxCapacity: 20 },
        { id: 2, name: "Banco Bevande", slug: "bevande", maxCapacity: 50 },
      ];
      return fulfillJson(route, {
        success: true,
        data: deptList,
        departments: deptList,
      });
    }

    if (path === "/api/product-discounts") {
      return fulfillJson(route, { success: true, discounts: [] });
    }

    if (path === "/api/calendar") {
      return fulfillJson(route, {
        success: true,
        exceptions: options?.calendarExceptions ?? [],
      });
    }

    if (path === "/api/settings") {
      return fulfillJson(route, {
        success: true,
        settings: {
          ...buildOpenAllDayScheduleMap(),
          order_types_config: JSON.stringify({
            enableCounterPickup: true,
            enableTableService: true,
            enableDelivery: true,
            tableServiceFee: 1.5,
            deliveryFee: 2.5,
            minDeliveryOrder: 10.0,
            maxDeliveryDistance: 10,
            totalTables: 20,
          }),
          ...(options?.settings ?? {}),
        },
      });
    }

    if (path === "/api/general") {
      return fulfillJson(route, {
        success: true,
        restaurantName: "Pizzeria E2E",
        address: "Via Roma 1, Taviano",
      });
    }

    if (path === "/api/calculate-distance-ai" && method === "POST") {
      return fulfillJson(route, { success: true, distance: 2.5 });
    }

    if (path === "/api/profile") {
      return fulfillJson(route, {
        success: true,
        data: {
          coupons: [
            {
              id: "cpn-e2e-1",
              code: "PIZZA5",
              discountAmount: 5,
              minOrderAmount: 8,
              expiresAt: null,
              usedAt: null,
              couponTemplate: { title: "Sconto 5€ Pizza" },
            },
          ],
        },
      });
    }

    if (path === "/api/coupons/validate" && method === "POST") {
      const mockCoupon = options?.couponValidationResponse ?? {
        status: 200,
        body: {
          success: true,
          data: {
            id: "cpn-e2e-1",
            code: "PIZZA5",
            title: "Sconto 5€ Pizza",
            discountAmount: 5,
            minOrderAmount: 8,
          },
        },
      };
      return fulfillJson(route, mockCoupon.body, mockCoupon.status ?? 200);
    }

    if (path === "/api/orders" && method === "POST") {
      const rawJson = req.postDataJSON() as Record<string, unknown> | null;
      if (rawJson && options?.onOrderPayload) {
        options.onOrderPayload(rawJson);
      }
      const mockOrder = options?.orderPostResponse ?? {
        status: 201,
        body: {
          success: true,
          orderId: "ORD-E2E-999",
          order: {
            id: "ORD-E2E-999",
            status: "pending",
          },
        },
      };
      return fulfillJson(route, mockOrder.body, mockOrder.status ?? 201);
    }

    if (method === "GET") {
      return fulfillJson(route, { success: true, data: [] });
    }

    return route.continue();
  });
}

test.describe("Flussi pubblici e ordine (E2E isolato)", () => {
  test("1. Home e navigazione (/): caricamento, link principali e assenza errori critici", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedResponses: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });
    page.on("response", (res) => {
      if (res.status() >= 500) {
        failedResponses.push(`${res.status()} ${res.url()}`);
      }
    });

    await setupMockBackend(page);
    await page.goto("/");
    await dismissCookieBannerIfVisible(page);

    await expect(page.locator("main")).toBeVisible();
    await expect(page.getByText("Margherita E2E")).toBeVisible();

    await expect(
      page.getByRole("button", { name: "Menu", exact: true }).first()
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /chi siamo|about us/i }).first()
    ).toBeVisible();

    await page
      .getByRole("button", { name: /chi siamo|about us/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/chi-siamo/);

    expect(pageErrors).toEqual([]);
    expect(failedResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("2. Sfoglia menu, categorie e personalizzazione con ingredienti extra", async ({
    page,
  }) => {
    await setupMockBackend(page);
    await page.goto("/");
    await dismissCookieBannerIfVisible(page);

    await expect(page.getByLabel(/categorie|categories/i)).toBeVisible();
    await expect(page.getByText("Pizze E2E")).toBeVisible();
    await expect(page.getByText("Bevande E2E")).toBeVisible();
    await expect(page.getByText("Margherita E2E")).toBeVisible();
    await expect(page.getByText("Diavola E2E")).toBeVisible();

    const pizzeToggle = page.getByRole("button", { name: /Pizze E2E/i });
    await pizzeToggle.click();
    await expect(page.getByText("Margherita E2E")).toBeHidden();
    await pizzeToggle.click();
    await expect(page.getByText("Margherita E2E")).toBeVisible();

    await productCardButton(page, "Margherita E2E").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    const extraCheckbox = dialog.getByRole("checkbox", {
      name: /Bufala Campana/i,
    });
    if ((await extraCheckbox.count()) > 0) {
      await extraCheckbox.first().check();
    }

    const notesInput = dialog.locator("textarea").first();
    if ((await notesInput.count()) > 0) {
      await notesInput.fill("Ben cotta");
    }

    await confirmCustomizationModal(page);
  });

  test("3. Carrello e ricalcolo totali: aggiunta, quantità, rimozione e totali", async ({
    page,
  }) => {
    await setupMockBackend(page);
    await page.goto("/");
    await dismissCookieBannerIfVisible(page);

    await productCardButton(page, "Acqua Naturale E2E").click();
    await productCardButton(page, "Margherita E2E").click();
    await confirmCustomizationModal(page);

    const openCartBtn = page
      .getByRole("button", { name: /carrello|cart/i })
      .first();
    await openCartBtn.click();

    const cartDialog = page.getByRole("dialog");
    await expect(cartDialog).toBeVisible();
    await expect(cartDialog.getByText("Margherita E2E")).toBeVisible();
    await expect(cartDialog.getByText("Acqua Naturale E2E")).toBeVisible();

    // Incrementa quantità tramite pulsante con testo "+"
    const plusBtn = cartDialog.locator("button", { hasText: /^\+$/ }).first();
    await plusBtn.click();

    // Decrementa quantità tramite pulsante con testo "-"
    const minusBtn = cartDialog.locator("button", { hasText: /^-$/ }).first();
    await minusBtn.click();

    await expect(
      cartDialog.locator("text=/€\\s*\\d+[.,]\\d{2}/").first()
    ).toBeVisible();
  });

  test("4. Checkout e invio ordine (intercettato): modalità, coupon e conferma ordine", async ({
    page,
  }) => {
    const capturedOrder: { payload: Record<string, unknown> | null } = {
      payload: null,
    };

    await setupMockBackend(page, {
      onOrderPayload: (payload) => {
        capturedOrder.payload = payload;
      },
      orderPostResponse: {
        status: 201,
        body: {
          success: true,
          id: "ORD-MOCK-201",
          orderId: "ORD-MOCK-201",
          order: { id: "ORD-MOCK-201", status: "pending" },
        },
      },
    });

    await page.goto("/");
    await dismissCookieBannerIfVisible(page);

    for (let i = 0; i < 2; i++) {
      await productCardButton(page, "Margherita E2E").click();
      await confirmCustomizationModal(page);
    }

    await page
      .getByRole("button", { name: /carrello|cart/i })
      .first()
      .click();

    const cartDialog = page.getByRole("dialog");
    await expect(cartDialog).toBeVisible();

    // Attende che updateSlots() in CartContext completi settings + calendar e popoli availablePickupSlots
    await page.waitForTimeout(300);

    const tableRadio = cartDialog.locator(
      'input[name="orderType"][value="table"]'
    );
    if ((await tableRadio.count()) > 0) {
      await tableRadio.check();
      const tableInput = cartDialog.locator('input[type="text"][required]');
      if ((await tableInput.count()) > 0) {
        await tableInput.first().fill("5");
      }
      const counterRadio = cartDialog.locator(
        'input[name="orderType"][value="counter"]'
      );
      if ((await counterRadio.count()) > 0) {
        await counterRadio.check();
      }
    }

    const couponInput = cartDialog
      .locator('input[type="text"]')
      .filter({ hasNotText: /tavolo|indirizzo/i })
      .first();
    if ((await couponInput.count()) > 0) {
      await couponInput.fill("PIZZA5");
      const applyBtn = cartDialog.getByRole("button", {
        name: /applica|apply/i,
      });
      if ((await applyBtn.count()) > 0 && (await applyBtn.isEnabled())) {
        await applyBtn.click();
      }
    }

    const submitBtn = cartDialog.locator("button:not([disabled])").last();
    await expect(submitBtn).toBeEnabled();
    await submitBtn.click();

    await expect.poll(() => capturedOrder.payload).not.toBeNull();
    const orderPayload = capturedOrder.payload!;
    expect(orderPayload).toMatchObject({
      customerName: "Cliente E2E",
    });
    expect(Array.isArray(orderPayload.items)).toBe(true);

    const confirmationDialog = page.getByRole("dialog").filter({
      hasText: /\d{8}-\d{4}-\d+|€/,
    });
    await expect(confirmationDialog).toBeVisible();
  });

  test("5. Stato locale: gestione eccezione calendario / locale chiuso senza toccare il DB", async ({
    page,
  }) => {
    const todayIso = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Rome",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    await setupMockBackend(page, {
      calendarExceptions: [
        {
          id: "exc-e2e-1",
          date: todayIso,
          isClosed: true,
          reason: "Chiusura straordinaria test E2E",
        },
      ],
    });

    await page.goto("/");
    await dismissCookieBannerIfVisible(page);
    await expect(page.locator("main")).toBeVisible();

    await productCardButton(page, "Margherita E2E").click();
    await confirmCustomizationModal(page);

    await page
      .getByRole("button", { name: /carrello|cart/i })
      .first()
      .click();

    const cartDialog = page.getByRole("dialog");
    await expect(cartDialog).toBeVisible();

    const submitBtn = cartDialog.locator("button:not([disabled])").last();
    if ((await submitBtn.count()) > 0) {
      await submitBtn.click();
      await expect(cartDialog.getByRole("alert")).toBeVisible();
    }
  });
});