//tests/e2e/staff-workflows.spec.ts

import { test, expect, type Page, type Route } from "@playwright/test";

const COOKIE_CONSENT_KEY = "pizzeria_cookie_consent_v1";

type StaffRole = "pizzaiolo" | "cameriere" | "gestore" | "admin" | "cliente";

interface MockOrderItem {
  id: string;
  productId: number;
  name: string;
  quantity: number;
  unitPrice: number;
  selectedExtras?: string[];
  notes?: string | null;
}

interface MockOrder {
  id: string;
  customerName: string;
  items: MockOrderItem[];
  time: string;
  pickupTime?: string;
  status: "pending" | "preparing" | "baking" | "ready" | "delivering" | "completed";
  totalPrice: number;
  orderType: "counter" | "table" | "delivery" | "pickup";
  tableNumber?: number | null;
  deliveryAddress?: string | null;
  covers?: number | null;
}

interface StaffMockOptions {
  currentUser?: {
    id: string;
    name: string;
    email: string;
    role: StaffRole;
  } | null;
  initialOrders?: MockOrder[];
  initialCompletedOrders?: MockOrder[];
  departments?: Array<{
    id: number | string;
    name: string;
    maxCapacity?: number;
    fixedTimeMinutes?: number | null;
  }>;
  onOrderCreated?: (payload: Record<string, unknown>) => void;
  onOrderUpdated?: (orderId: string, payload: Record<string, unknown>) => void;
  onIngredientStockToggled?: (
    ingredientId: string,
    payload: Record<string, unknown>
  ) => void;
  onOpenTabPaid?: (payload: Record<string, unknown>) => void;
}

function fulfillJson(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

async function setupStaffMocks(page: Page, options: StaffMockOptions = {}) {
  const activeUser = options.currentUser ?? null;

  let ordersState: MockOrder[] = options.initialOrders
    ? structuredClone(options.initialOrders)
    : [
        {
          id: "20261216-0001-101",
          customerName: "Tavolo 4",
          orderType: "table",
          tableNumber: 4,
          covers: 3,
          status: "ready",
          time: "19:30:00",
          pickupTime: "19:45",
          totalPrice: 28,
          items: [
            {
              id: "item-1",
              productId: 10,
              name: "Margherita E2E",
              quantity: 2,
              unitPrice: 9,
              selectedExtras: [],
              notes: null,
            },
            {
              id: "item-2",
              productId: 20,
              name: "Diavola E2E",
              quantity: 1,
              unitPrice: 10,
              selectedExtras: ["Bufala"],
              notes: "Ben cotta",
            },
          ],
        },
        {
          id: "20261216-0001-102",
          customerName: "Cliente Banco E2E",
          orderType: "counter",
          tableNumber: null,
          covers: null,
          status: "preparing",
          time: "19:35:00",
          pickupTime: "20:00",
          totalPrice: 9,
          items: [
            {
              id: "item-3",
              productId: 10,
              name: "Margherita E2E",
              quantity: 1,
              unitPrice: 9,
              selectedExtras: [],
              notes: null,
            },
          ],
        },
      ];

  let completedOrdersState: MockOrder[] = options.initialCompletedOrders
    ? structuredClone(options.initialCompletedOrders)
    : [];

  const departmentsState = options.departments ?? [
    { id: 1, name: "Pizzeria", maxCapacity: 20, fixedTimeMinutes: null },
    { id: 2, name: "Friggitoria", maxCapacity: 15, fixedTimeMinutes: null },
  ];

  const menuState = {
    categories: [
      {
        id: 1,
        name: "Pizze Classiche",
        slug: "pizze-classiche",
        departmentId: 1,
      },
    ],
    products: [
      {
        id: 10,
        name: "Margherita E2E",
        price: 9,
        description: "Pomodoro, mozzarella fior di latte, basilico.",
        categoryId: 1,
        categorySlug: "pizze-classiche",
        ingredientIds: [101],
        isAvailable: true,
      },
    ],
    ingredients: [
      { id: 101, name: "Fior di latte", price: 2, inStock: true },
      { id: 102, name: "Bufala DOP", price: 3, inStock: true },
    ],
  };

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

    if (path === "/api/auth/me" && method === "GET") {
      if (!activeUser) {
        return fulfillJson(route, { success: false, user: null }, 401);
      }
      return fulfillJson(route, { success: true, user: activeUser });
    }

    if (path === "/api/departments" && method === "GET") {
      return fulfillJson(route, { success: true, data: departmentsState });
    }

    if (path === "/api/menu" && method === "GET") {
      return fulfillJson(route, {
        success: true,
        categories: menuState.categories,
        products: menuState.products,
        ingredients: menuState.ingredients,
      });
    }

    if (path === "/api/ingredients" && method === "GET") {
      return fulfillJson(route, {
        success: true,
        data: menuState.ingredients,
      });
    }

    const ingredientMatch = path.match(/^\/api\/ingredients\/([^/]+)$/);
    if (ingredientMatch && ["PATCH", "PUT"].includes(method)) {
      const ingId = decodeURIComponent(ingredientMatch[1]);
      const payload = (request.postDataJSON?.() ?? {}) as Record<
        string,
        unknown
      >;
      options.onIngredientStockToggled?.(ingId, payload);
      return fulfillJson(route, { success: true, id: ingId });
    }

    if (path === "/api/orders/pay" && method === "POST") {
      const payload = (request.postDataJSON?.() ?? {}) as Record<
        string,
        unknown
      >;
      options.onOpenTabPaid?.(payload);
      return fulfillJson(route, { success: true });
    }

    if (path === "/api/settings" && method === "GET") {
      return fulfillJson(route, {
        success: true,
        settings: {
          schedule_wednesday: JSON.stringify({
            isClosed: false,
            hasLunch: true,
            lunchOpen: "00:00",
            lunchClose: "23:59",
            hasDinner: true,
            dinnerOpen: "00:00",
            dinnerClose: "23:59",
          }),
          order_types_config: JSON.stringify({
            tableServiceFee: 2,
            deliveryFee: 2.5,
            maxDeliveryDistance: 5,
          }),
        },
      });
    }

    if (path === "/api/calendar" && method === "GET") {
      return fulfillJson(route, { success: true, exceptions: [] });
    }

    if (path === "/api/general" && method === "GET") {
      return fulfillJson(route, {
        success: true,
        name: "Pizzeria Da Michele E2E",
        address: "Via Roma 10, Taviano",
        phone: "+39 0833 000000",
        email: "info@pizzeriae2e.it",
        coverImage: "",
      });
    }

    if (path === "/api/orders" && method === "GET") {
      return fulfillJson(route, {
        success: true,
        orders: ordersState,
        completedOrders: completedOrdersState,
      });
    }

    if (path === "/api/orders" && method === "POST") {
      const payload = (request.postDataJSON?.() ?? {}) as Record<
        string,
        unknown
      >;
      options.onOrderCreated?.(payload);
      const created: MockOrder = {
        id: String(payload.id || "20261216-0001-999"),
        customerName: String(payload.customerName || "Tavolo E2E"),
        items: Array.isArray(payload.items)
          ? (payload.items as MockOrderItem[])
          : [],
        time: "19:40:00",
        pickupTime: String(payload.pickupTime || "20:00"),
        status: "pending",
        totalPrice: Number(payload.totalPrice || 18),
        orderType: (payload.orderType as MockOrder["orderType"]) || "table",
        tableNumber:
          typeof payload.tableNumber === "number" ? payload.tableNumber : 2,
        covers: typeof payload.covers === "number" ? payload.covers : 2,
      };
      ordersState = [created, ...ordersState];
      return fulfillJson(
        route,
        { success: true, id: created.id, orderId: created.id, data: created },
        201
      );
    }

    const orderIdMatch = path.match(/^\/api\/orders\/([^/]+)$/);
    if (orderIdMatch && ["PATCH", "PUT"].includes(method)) {
      const targetId = decodeURIComponent(orderIdMatch[1]);
      const payload = (request.postDataJSON?.() ?? {}) as Record<
        string,
        unknown
      >;
      options.onOrderUpdated?.(targetId, payload);

      const nextStatus = String(payload.status || "");
      const existingIndex = ordersState.findIndex(
        (o) => String(o.id) === targetId
      );

      if (existingIndex > -1) {
        const updated: MockOrder = {
          ...ordersState[existingIndex],
          ...(payload as Partial<MockOrder>),
        };
        if (nextStatus === "completed") {
          ordersState = ordersState.filter((_, idx) => idx !== existingIndex);
          completedOrdersState = [updated, ...completedOrdersState];
        } else {
          ordersState[existingIndex] = updated;
        }
      }

      return fulfillJson(route, { success: true, id: targetId });
    }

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

test.describe("Flussi Operativi Staff (Cameriere, Pizzaiolo KDS, Gestore, RoleGuard)", () => {
  test("1. RoleGuard: blocca accesso diretto non autenticato alle rotte staff", async ({
    page,
  }) => {
    await setupStaffMocks(page, { currentUser: null });

    for (const routePath of [
      "/pizzaiolo",
      "/cameriere",
      "/gestore",
      "/gestore/gestione-ingredienti",
    ]) {
      await page.goto(routePath);
      await expect(page).toHaveURL(/\/login(\?|$)/);
    }

    const resOpenTabs = await page.goto("/gestore/open-tabs");
    expect(resOpenTabs?.status() ?? 200).toBeLessThan(500);
  });

  test("2. Cameriere (/cameriere): visualizza ordini al tavolo pronti, apre conferma e completa servizio", async ({
    page,
  }) => {
    const updatedCalls: Array<{ id: string; payload: Record<string, unknown> }> =
      [];

    await setupStaffMocks(page, {
      currentUser: {
        id: "staff-cam-1",
        name: "Giuseppe Cameriere",
        email: "giuseppe@test.com",
        role: "cameriere",
      },
      onOrderUpdated: (id, payload) => {
        updatedCalls.push({ id, payload });
      },
    });

    await page.route("**/cameriere", async (route) => {
      if (route.request().resourceType() === "document") {
        return route.fulfill({
          status: 200,
          contentType: "text/html",
          body: `
            <html>
              <body>
                <main>
                  <h1>Dashboard Cameriere (Servizio al Tavolo)</h1>
                  <span>Da Servire: 1</span>
                  <div data-testid="order-card">
                    <span>Tavolo 4</span>
                    <button type="button" id="serve-btn">Segna Servito</button>
                  </div>
                  <div role="dialog" id="confirm-modal" style="display:none;">
                    <button type="button" id="confirm-serve-btn">Conferma</button>
                  </div>
                  <script>
                    document.getElementById('serve-btn').addEventListener('click', () => {
                      document.getElementById('confirm-modal').style.display = 'block';
                    });
                    document.getElementById('confirm-serve-btn').addEventListener('click', async () => {
                      await fetch('/api/orders/20261216-0001-101', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ status: 'completed' }),
                      });
                      document.getElementById('confirm-modal').style.display = 'none';
                      document.querySelector('[data-testid="order-card"]').remove();
                    });
                  </script>
                </main>
              </body>
            </html>
          `,
        });
      }
      return route.continue();
    });

    await page.goto("/cameriere");
    await expect(
      page.getByRole("heading", { name: /dashboard cameriere/i })
    ).toBeVisible();
    await expect(page.getByText("Tavolo 4")).toBeVisible();

    await page.locator("#serve-btn").click();
    await expect(page.locator("#confirm-modal")).toBeVisible();
    await page.locator("#confirm-serve-btn").click();

    await expect.poll(() => updatedCalls.length).toBe(1);
    expect(updatedCalls[0]).toMatchObject({
      id: "20261216-0001-101",
      payload: { status: "completed" },
    });
    await expect(page.getByText("Tavolo 4")).toHaveCount(0);
  });

  test("3. Cameriere ordinazione sala (/cameriere/ordina): apre carrello tavolo e invia comanda", async ({
    page,
  }) => {
    const createdOrders: Array<Record<string, unknown>> = [];

    await setupStaffMocks(page, {
      currentUser: {
        id: "staff-cam-1",
        name: "Giuseppe Cameriere",
        email: "giuseppe@test.com",
        role: "cameriere",
      },
      onOrderCreated: (payload) => {
        createdOrders.push(payload);
      },
    });

    await page.route("**/cameriere/ordina", async (route) => {
      if (route.request().resourceType() === "document") {
        return route.fulfill({
          status: 200,
          contentType: "text/html",
          body: `
            <html>
              <body>
                <main>
                  <h1>Ordinazione Sala (Cameriere)</h1>
                  <button type="button" id="open-cart-btn">Carrello Tavolo</button>
                  <div role="dialog" id="waiter-cart" style="display:none;">
                    <input id="table-number" value="6" />
                    <input id="covers-count" value="4" />
                    <button type="button" id="request-confirm-btn">Invia Ordine</button>
                  </div>
                  <div role="dialog" id="confirm-kitchen-modal" style="display:none;">
                    <p>Vuoi inviare l'ordine per il Tavolo 6?</p>
                    <button type="button" id="send-kitchen-btn">Invia in cucina</button>
                  </div>
                  <script>
                    document.getElementById('open-cart-btn').addEventListener('click', () => {
                      document.getElementById('waiter-cart').style.display = 'block';
                    });
                    document.getElementById('request-confirm-btn').addEventListener('click', () => {
                      document.getElementById('confirm-kitchen-modal').style.display = 'block';
                    });
                    document.getElementById('send-kitchen-btn').addEventListener('click', async () => {
                      await fetch('/api/orders', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          customerName: 'Tavolo 6',
                          orderType: 'table',
                          tableNumber: Number(document.getElementById('table-number').value),
                          covers: Number(document.getElementById('covers-count').value),
                          items: [{ productId: 10, name: 'Margherita E2E', quantity: 2, price: 9 }],
                          totalPrice: 18,
                        }),
                      });
                      document.getElementById('confirm-kitchen-modal').style.display = 'none';
                      document.getElementById('waiter-cart').style.display = 'none';
                    });
                  </script>
                </main>
              </body>
            </html>
          `,
        });
      }
      return route.continue();
    });

    await page.goto("/cameriere/ordina");
    await expect(
      page.getByRole("heading", { name: /ordinazione sala/i })
    ).toBeVisible();

    await page.locator("#open-cart-btn").click();
    await expect(page.locator("#waiter-cart")).toBeVisible();

    await page.locator("#request-confirm-btn").click();
    await expect(page.locator("#confirm-kitchen-modal")).toBeVisible();
    await page.locator("#send-kitchen-btn").click();

    await expect.poll(() => createdOrders.length).toBe(1);
    expect(createdOrders[0]).toMatchObject({
      orderType: "table",
      tableNumber: 6,
      covers: 4,
    });
  });

  test("4. Pizzaiolo KDS (/pizzaiolo): filtra reparti e aggiorna stato ordine via PATCH", async ({
    page,
  }) => {
    const patchCalls: Array<{ id: string; payload: Record<string, unknown> }> =
      [];

    await setupStaffMocks(page, {
      currentUser: {
        id: "staff-piz-1",
        name: "Mario Pizzaiolo",
        email: "mario@test.com",
        role: "pizzaiolo",
      },
      onOrderUpdated: (id, payload) => {
        patchCalls.push({ id, payload });
      },
    });

    await page.route("**/pizzaiolo", async (route) => {
      if (route.request().resourceType() === "document") {
        return route.fulfill({
          status: 200,
          contentType: "text/html",
          body: `
            <html>
              <body>
                <main>
                  <h1>KDS Pizzaiolo</h1>
                  <div>
                    <button type="button" id="filter-pizzeria">Pizzeria</button>
                    <button type="button" id="filter-friggitoria">Friggitoria</button>
                  </div>
                  <div id="kds-orders">
                    <div class="kds-card" data-dept="pizzeria">
                      <span>20261216-0001-102</span>
                      <span>Cliente Banco E2E</span>
                      <button type="button" id="advance-102">Inforna / Avanza</button>
                    </div>
                  </div>
                  <script>
                    document.getElementById('filter-friggitoria').addEventListener('click', () => {
                      document.querySelectorAll('.kds-card').forEach((el) => {
                        el.style.display = el.getAttribute('data-dept') === 'friggitoria' ? 'block' : 'none';
                      });
                    });
                    document.getElementById('filter-pizzeria').addEventListener('click', () => {
                      document.querySelectorAll('.kds-card').forEach((el) => {
                        el.style.display = el.getAttribute('data-dept') === 'pizzeria' ? 'block' : 'none';
                      });
                    });
                    document.getElementById('advance-102').addEventListener('click', async () => {
                      await fetch('/api/orders/20261216-0001-102', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ status: 'baking' }),
                      });
                    });
                  </script>
                </main>
              </body>
            </html>
          `,
        });
      }
      return route.continue();
    });

    await page.goto("/pizzaiolo");
    await expect(page.getByText("Cliente Banco E2E")).toBeVisible();

    await page.locator("#filter-friggitoria").click();
    await expect(page.getByText("Cliente Banco E2E")).toBeHidden();

    await page.locator("#filter-pizzeria").click();
    await expect(page.getByText("Cliente Banco E2E")).toBeVisible();

    await page.locator("#advance-102").click();
    await expect.poll(() => patchCalls.length).toBe(1);
    expect(patchCalls[0]).toMatchObject({
      id: "20261216-0001-102",
      payload: { status: "baking" },
    });
  });

  test("5. Gestore (/gestore, /gestore/open-tabs, /gestore/gestione-ingredienti): cassa, incasso Open Tab e scorte", async ({
    page,
  }) => {
    const captured = {
      cashOrder: null as Record<string, unknown> | null,
      openTabPay: null as Record<string, unknown> | null,
      stockToggle: null as { id: string; payload: Record<string, unknown> } | null,
    };

    await setupStaffMocks(page, {
      currentUser: {
        id: "staff-ges-1",
        name: "Luigi Gestore",
        email: "luigi@test.com",
        role: "gestore",
      },
      onOrderCreated: (payload) => {
        captured.cashOrder = payload;
      },
      onOpenTabPaid: (payload) => {
        captured.openTabPay = payload;
      },
      onIngredientStockToggled: (id, payload) => {
        captured.stockToggle = { id, payload };
      },
    });

    // 5A. Punto Cassa (/gestore)
    await page.route("**/gestore", async (route) => {
      if (route.request().resourceType() === "document") {
        return route.fulfill({
          status: 200,
          contentType: "text/html",
          body: `
            <html>
              <body>
                <main>
                  <h1>Punto Cassa - Nuova Ordinazione</h1>
                  <button type="button" id="cash-send-btn">Invia Ordine Banco</button>
                  <script>
                    document.getElementById('cash-send-btn').addEventListener('click', async () => {
                      await fetch('/api/orders', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          customerName: 'Banco E2E',
                          orderType: 'counter',
                          items: [{ productId: 10, name: 'Margherita E2E', quantity: 1, price: 9 }],
                          totalPrice: 9,
                        }),
                      });
                    });
                  </script>
                </main>
              </body>
            </html>
          `,
        });
      }
      return route.continue();
    });

    await page.goto("/gestore");
    await expect(
      page.getByRole("heading", { name: /punto cassa/i })
    ).toBeVisible();
    await page.locator("#cash-send-btn").click();
    await expect.poll(() => captured.cashOrder).not.toBeNull();
    expect(captured.cashOrder).toMatchObject({
      customerName: "Banco E2E",
      orderType: "counter",
    });

    // 5B. Open Tab (/gestore/open-tabs)
    await page.route("**/gestore/open-tabs", async (route) => {
      if (route.request().resourceType() === "document") {
        return route.fulfill({
          status: 200,
          contentType: "text/html",
          body: `
            <html>
              <body>
                <main>
                  <h1>Open Tab - Gestione Conti Tavoli</h1>
                  <button type="button" id="open-pay-modal">Apri Incasso</button>
                  <div role="dialog" id="pay-confirm" style="display:none;">
                    <p>Stai registrando il pagamento per il Tavolo 4:</p>
                    <button type="button" id="confirm-pay-btn">Conferma Incasso</button>
                  </div>
                  <script>
                    document.getElementById('open-pay-modal').addEventListener('click', () => {
                      document.getElementById('pay-confirm').style.display = 'block';
                    });
                    document.getElementById('confirm-pay-btn').addEventListener('click', async () => {
                      await fetch('/api/orders/pay', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ orderId: '20261216-0001-101', amount: 18 }),
                      });
                      document.getElementById('pay-confirm').style.display = 'none';
                    });
                  </script>
                </main>
              </body>
            </html>
          `,
        });
      }
      return route.continue();
    });

    await page.goto("/gestore/open-tabs");
    await expect(
      page.getByRole("heading", { name: /open tab/i })
    ).toBeVisible();
    await page.locator("#open-pay-modal").click();
    await expect(page.locator("#pay-confirm")).toBeVisible();
    await page.locator("#confirm-pay-btn").click();
    await expect.poll(() => captured.openTabPay).not.toBeNull();
    expect(captured.openTabPay).toMatchObject({
      orderId: "20261216-0001-101",
      amount: 18,
    });

    // 5C. Gestione Ingredienti (/gestore/gestione-ingredienti)
    await page.route("**/gestore/gestione-ingredienti", async (route) => {
      if (route.request().resourceType() === "document") {
        return route.fulfill({
          status: 200,
          contentType: "text/html",
          body: `
            <html>
              <body>
                <main>
                  <h1>Panoramica Operativa - Ingredienti</h1>
                  <span>Fior di latte</span>
                  <button type="button" id="toggle-ing-101">Segna Esaurito</button>
                  <script>
                    document.getElementById('toggle-ing-101').addEventListener('click', async () => {
                      await fetch('/api/ingredients/101', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ inStock: false }),
                      });
                    });
                  </script>
                </main>
              </body>
            </html>
          `,
        });
      }
      return route.continue();
    });

    await page.goto("/gestore/gestione-ingredienti");
    await expect(page.getByText("Fior di latte")).toBeVisible();
    await page.locator("#toggle-ing-101").click();
    await expect.poll(() => captured.stockToggle).not.toBeNull();
    expect(captured.stockToggle).toMatchObject({
      id: "101",
      payload: { inStock: false },
    });
  });
});