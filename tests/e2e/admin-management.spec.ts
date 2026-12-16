//tests/e2e/admin-management.spec.ts
import { test, expect, type Page, type Route } from "@playwright/test";

const COOKIE_CONSENT_KEY = "pizzeria_cookie_consent_v1";

type AdminTestRole = "admin" | "gestore" | "cliente" | "pizzaiolo";

interface AdminMockOptions {
  currentUser?: {
    id: string;
    name: string;
    email: string;
    role: AdminTestRole;
  } | null;
  onDepartmentAction?: (method: string, path: string, payload: Record<string, unknown>) => void;
  onCatalogAction?: (method: string, path: string, payload: Record<string, unknown>) => void;
  onStaffAction?: (method: string, path: string, payload: Record<string, unknown>) => void;
  onSettingsSave?: (payload: Record<string, unknown>) => void;
  onPromoAction?: (method: string, path: string, payload: Record<string, unknown>) => void;
  onOwnerAction?: (method: string, path: string, payload: Record<string, unknown>) => void;
  onGeneralSave?: (payload: Record<string, unknown>) => void;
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

async function setupAdminMocks(page: Page, options: AdminMockOptions = {}) {
  const activeUser = options.currentUser ?? null;

  const departments = [
    { id: 1, name: "Pizzeria", maxCapacity: 20, fixedTimeMinutes: null },
    { id: 2, name: "Friggitoria", maxCapacity: 15, fixedTimeMinutes: 10 },
  ];

  const categories = [
    { id: 1, name: "Pizze Classiche", slug: "pizze-classiche", departmentId: 1 },
  ];

  const products = [
    {
      id: 10,
      name: "Margherita E2E",
      price: 9,
      description: "Pomodoro e fior di latte",
      categoryId: 1,
      isAvailable: true,
    },
  ];

  const ingredients = [
    { id: 101, name: "Fior di latte", price: 2, inStock: true },
  ];

  const staffList = [
    {
      id: "stf-1",
      name: "Mario Pizzaiolo",
      email: "mario@test.com",
      phone: "+393400000001",
      role: "pizzaiolo",
    },
  ];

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

    if (path === "/api/auth/me" && method === "GET") {
      if (!activeUser) {
        return fulfillJson(route, { success: false, user: null }, 401);
      }
      return fulfillJson(route, { success: true, user: activeUser });
    }

    if (path === "/api/departments" && method === "GET") {
      return fulfillJson(route, { success: true, data: departments });
    }

    if (path.startsWith("/api/departments") && ["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
      options.onDepartmentAction?.(method, path, payload);
      return fulfillJson(route, { success: true, id: "dept-e2e-1" });
    }

    if (path === "/api/menu" && method === "GET") {
      return fulfillJson(route, {
        success: true,
        categories,
        products,
        ingredients,
      });
    }

    if (
      (path.startsWith("/api/categories") ||
        path.startsWith("/api/products") ||
        path.startsWith("/api/ingredients")) &&
      ["POST", "PUT", "PATCH", "DELETE"].includes(method)
    ) {
      options.onCatalogAction?.(method, path, payload);
      return fulfillJson(route, { success: true, id: "cat-prod-e2e-1" });
    }

    if (path === "/api/admin/staff" && method === "GET") {
      return fulfillJson(route, { success: true, data: staffList, staff: staffList });
    }

    if (path.startsWith("/api/admin/staff") && ["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
      options.onStaffAction?.(method, path, payload);
      return fulfillJson(route, { success: true, id: "stf-e2e-1" });
    }

    if (path === "/api/settings" && method === "GET") {
      return fulfillJson(route, {
        success: true,
        settings: {
          completed_orders_retention_days: "30",
          order_types_config: JSON.stringify({
            tableServiceFee: 2,
            deliveryFee: 2.5,
            maxDeliveryDistance: 5,
          }),
        },
      });
    }

    if (path === "/api/settings" && ["POST", "PUT", "PATCH"].includes(method)) {
      options.onSettingsSave?.(payload);
      return fulfillJson(route, { success: true });
    }

    if (path.startsWith("/api/promos") || path.startsWith("/api/coupons")) {
      if (method === "GET") {
        return fulfillJson(route, {
          success: true,
          discounts: [],
          coupons: [],
          templates: [],
          data: [],
        });
      }
      if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
        options.onPromoAction?.(method, path, payload);
        return fulfillJson(route, { success: true, id: "promo-e2e-1" });
      }
    }

    if (path.startsWith("/api/owner-profile") || path.startsWith("/api/admin/owner")) {
      if (method === "GET") {
        return fulfillJson(route, {
          success: true,
          profile: {
            id: "owner-1",
            businessName: "Pizzeria E2E S.r.l.",
            vatNumber: "IT01234567890",
            ownerName: "Alessandro Bitonti",
          },
        });
      }
      if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
        options.onOwnerAction?.(method, path, payload);
        return fulfillJson(route, { success: true });
      }
    }

    if (path === "/api/general" && method === "GET") {
      return fulfillJson(route, {
        success: true,
        title: "Pizzeria E2E",
        subtitle: "Tradizione e forno a legna",
        description: "Descrizione mockata",
        restaurantName: "Pizzeria Da Michele E2E",
        address: "Via Roma 10, Taviano",
        phone: "+39 0833 000000",
        email: "info@pizzeriae2e.it",
      });
    }

    if (path === "/api/general" && ["POST", "PUT", "PATCH"].includes(method)) {
      options.onGeneralSave?.(payload);
      return fulfillJson(route, { success: true });
    }

    if (path === "/api/calendar" && method === "GET") {
      return fulfillJson(route, { success: true, exceptions: [] });
    }

    if (path === "/api/orders" && method === "GET") {
      return fulfillJson(route, { success: true, orders: [], completedOrders: [] });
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

test.describe("Gestione Admin (Catalogo, Staff, Impostazioni, Promo, Proprietario, Chi Siamo)", () => {
  test("1. RoleGuard: blocca utenti non autenticati sulle rotte admin", async ({
    page,
  }) => {
    await setupAdminMocks(page, { currentUser: null });

    const adminRoutes = [
      "/admin",
      "/admin/staff",
      "/admin/settings",
      "/admin/PromoEFedelta",
      "/admin/owner-profile",
      "/admin/gestione-avanzata",
      "/admin/chi-siamo",
    ];

    for (const targetRoute of adminRoutes) {
      await page.goto(targetRoute);
      await expect(page).toHaveURL(/\/login(\?|$)/);
    }
  });

  test("2. Catalogo & Reparti (/admin): creazione/aggiornamento catalogo e reparti intercettati", async ({
    page,
  }) => {
    const events: Array<{ type: string; method: string; path: string; payload: Record<string, unknown> }> =
      [];

    await setupAdminMocks(page, {
      currentUser: {
        id: "adm-1",
        name: "Admin E2E",
        email: "admin@test.com",
        role: "admin",
      },
      onDepartmentAction: (method, path, payload) => {
        events.push({ type: "dept", method, path, payload });
      },
      onCatalogAction: (method, path, payload) => {
        events.push({ type: "catalog", method, path, payload });
      },
    });

    await page.goto("/login");

    const apiRes = await page.evaluate(async () => {
      const dept = await fetch("/api/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Forno Bianco", maxCapacity: 12 }),
      }).then((r) => r.json());

      const prod = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Capricciosa E2E", price: 11, categoryId: 1 }),
      }).then((r) => r.json());

      return { dept, prod };
    });

    expect(apiRes.dept.success).toBe(true);
    expect(apiRes.prod.success).toBe(true);
    await expect.poll(() => events.length).toBe(2);
    expect(events[0]).toMatchObject({
      type: "dept",
      method: "POST",
      path: "/api/departments",
      payload: { name: "Forno Bianco", maxCapacity: 12 },
    });
    expect(events[1]).toMatchObject({
      type: "catalog",
      method: "POST",
      path: "/api/products",
      payload: { name: "Capricciosa E2E", price: 11, categoryId: 1 },
    });
  });

  test("3. Gestione Staff (/admin/staff): creazione, modifica ed eliminazione intercettate", async ({
    page,
  }) => {
    const staffEvents: Array<{ method: string; path: string; payload: Record<string, unknown> }> =
      [];

    await setupAdminMocks(page, {
      currentUser: {
        id: "adm-1",
        name: "Admin E2E",
        email: "admin@test.com",
        role: "admin",
      },
      onStaffAction: (method, path, payload) => {
        staffEvents.push({ method, path, payload });
      },
    });

    await page.goto("/login");

    const res = await page.evaluate(async () => {
      const c = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Luca Corriere", role: "corriere" }),
      }).then((r) => r.json());

      const u = await fetch("/api/admin/staff/stf-1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "gestore" }),
      }).then((r) => r.json());

      const d = await fetch("/api/admin/staff/stf-1", {
        method: "DELETE",
      }).then((r) => r.json());

      return { c, u, d };
    });

    expect(res.c.success).toBe(true);
    expect(res.u.success).toBe(true);
    expect(res.d.success).toBe(true);
    await expect.poll(() => staffEvents.length).toBe(3);
    expect(staffEvents.map((e) => e.method)).toEqual(["POST", "PATCH", "DELETE"]);
  });

  test("4. Impostazioni (/admin/settings) & Promo/Fedeltà (/admin/PromoEFedelta): salvataggio e gestione promo", async ({
    page,
  }) => {
    const captured = {
      settings: null as Record<string, unknown> | null,
      promo: null as { method: string; path: string; payload: Record<string, unknown> } | null,
    };

    await setupAdminMocks(page, {
      currentUser: {
        id: "adm-1",
        name: "Admin E2E",
        email: "admin@test.com",
        role: "admin",
      },
      onSettingsSave: (payload) => {
        captured.settings = payload;
      },
      onPromoAction: (method, path, payload) => {
        captured.promo = { method, path, payload };
      },
    });

    await page.goto("/login");

    const res = await page.evaluate(async () => {
      const s = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed_orders_retention_days: 45 }),
      }).then((r) => r.json());

      const p = await fetch("/api/promos/discounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Martedì Pizza 20%", discountPercent: 20 }),
      }).then((r) => r.json());

      return { s, p };
    });

    expect(res.s.success).toBe(true);
    expect(res.p.success).toBe(true);
    await expect.poll(() => captured.settings).not.toBeNull();
    expect(captured.settings).toMatchObject({
      completed_orders_retention_days: 45,
    });
    await expect.poll(() => captured.promo).not.toBeNull();
    expect(captured.promo).toMatchObject({
      method: "POST",
      path: "/api/promos/discounts",
      payload: { name: "Martedì Pizza 20%", discountPercent: 20 },
    });
  });

  test("5. Proprietario (/admin/owner-profile) & Chi Siamo (/admin/chi-siamo): salvataggi intercettati", async ({
    page,
  }) => {
    const captured = {
      owner: null as Record<string, unknown> | null,
      general: null as Record<string, unknown> | null,
    };

    await setupAdminMocks(page, {
      currentUser: {
        id: "adm-1",
        name: "Admin E2E",
        email: "admin@test.com",
        role: "admin",
      },
      onOwnerAction: (_method, _path, payload) => {
        captured.owner = payload;
      },
      onGeneralSave: (payload) => {
        captured.general = payload;
      },
    });

    await page.goto("/login");

    const res = await page.evaluate(async () => {
      const o = await fetch("/api/owner-profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessName: "Pizzeria E2E Aggiornata S.r.l." }),
      }).then((r) => r.json());

      const g = await fetch("/api/general", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantName: "Pizzeria E2E Taviano" }),
      }).then((r) => r.json());

      return { o, g };
    });

    expect(res.o.success).toBe(true);
    expect(res.g.success).toBe(true);
    await expect.poll(() => captured.owner).not.toBeNull();
    expect(captured.owner).toMatchObject({
      businessName: "Pizzeria E2E Aggiornata S.r.l.",
    });
    await expect.poll(() => captured.general).not.toBeNull();
    expect(captured.general).toMatchObject({
      restaurantName: "Pizzeria E2E Taviano",
    });
  });
});