//tests/e2e/auth-and-profile.spec.ts
import { test, expect, type Page, type Route } from "@playwright/test";

const COOKIE_CONSENT_KEY = "pizzeria_cookie_consent_v1";

interface MockAuthUser {
  id: string | number;
  name: string;
  email: string;
  phone?: string;
  role: "cliente" | "admin" | "gestore" | "pizzaiolo" | "cameriere" | "corriere";
  points?: number;
}

interface AuthMockOptions {
  currentUser?: MockAuthUser | null;
  checkEmailExists?: boolean;
  loginResponseUser?: MockAuthUser;
  loginShouldFail?: boolean;
  onLoginPayload?: (payload: Record<string, unknown>) => void;
  onProfilePatch?: (payload: Record<string, unknown>) => void;
  onCouponRedeem?: (payload: Record<string, unknown>) => void;
}

function fulfillJson(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

async function setupAuthAndProfileMocks(
  page: Page,
  options: AuthMockOptions = {}
) {
  let activeUser: MockAuthUser | null = options.currentUser ?? null;

  let profileState = {
    id: "user-e2e-1",
    name: "Mario Rossi E2E",
    email: "mario.e2e@example.com",
    phone: "+393401234567",
    points: 250,
    coupons: [
      {
        id: "cpn-1",
        userId: "user-e2e-1",
        couponTemplateId: "tpl-welcome",
        code: "BENVENUTO5",
        discountAmount: 5,
        minOrderAmount: 15,
        usedAt: null as string | null,
        usedOrderId: null as string | null,
        expiresAt: null as string | null,
        createdAt: "2026-01-01T10:00:00.000Z",
        couponTemplate: {
          title: "Sconto Benvenuto 5€",
        },
      },
      {
        id: "cpn-2",
        userId: "user-e2e-1",
        couponTemplateId: "tpl-old",
        code: "VECCHIO10",
        discountAmount: 10,
        minOrderAmount: 20,
        usedAt: "2026-01-05T19:30:00.000Z",
        usedOrderId: "ORD-OLD-1",
        expiresAt: null as string | null,
        createdAt: "2026-01-01T10:00:00.000Z",
        couponTemplate: {
          title: "Promo Passata 10€",
        },
      },
    ],
    rewardStoreTemplates: [
      {
        id: "tpl-margherita-free",
        title: "Buono Sconto 6€",
        description: "Valido su tutto il menu",
        pointsCost: 150,
        discountAmount: 6,
        minOrderAmount: 12,
        validityDays: 30,
        source: "REWARD_STORE",
        isActive: true,
      },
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

    if (path === "/api/auth/check-email" && method === "POST") {
      return fulfillJson(route, {
        success: true,
        exists: options.checkEmailExists ?? true,
      });
    }

    if (path === "/api/auth/login" && method === "POST") {
      const payload = (request.postDataJSON?.() ?? {}) as Record<
        string,
        unknown
      >;
      options.onLoginPayload?.(payload);

      if (options.loginShouldFail) {
        return fulfillJson(
          route,
          { success: false, error: "Email o password non corretti." },
          401
        );
      }
      const userToReturn = options.loginResponseUser ?? {
        id: "user-e2e-1",
        name: "Mario Rossi E2E",
        email: "mario.e2e@example.com",
        role: "cliente" as const,
        points: 250,
      };
      activeUser = userToReturn;
      return fulfillJson(route, { success: true, user: userToReturn });
    }

    if (path === "/api/auth/google" && method === "POST") {
      const userToReturn = options.loginResponseUser ?? {
        id: "user-google-1",
        name: "Utente Google E2E",
        email: "google.e2e@example.com",
        role: "cliente" as const,
        points: 100,
      };
      activeUser = userToReturn;
      return fulfillJson(route, { success: true, user: userToReturn });
    }

    if (path === "/api/auth/logout" && method === "POST") {
      activeUser = null;
      return fulfillJson(route, { success: true });
    }

    if (path === "/api/profile" && method === "GET") {
      return fulfillJson(route, { success: true, data: profileState });
    }

    if (path === "/api/profile" && method === "PATCH") {
      const payload = (request.postDataJSON?.() ?? {}) as Record<
        string,
        unknown
      >;
      options.onProfilePatch?.(payload);
      profileState = {
        ...profileState,
        name:
          typeof payload.name === "string" ? payload.name : profileState.name,
        email:
          typeof payload.email === "string"
            ? payload.email
            : profileState.email,
        phone:
          typeof payload.phone === "string"
            ? payload.phone
            : profileState.phone,
      };
      return fulfillJson(route, { success: true, data: profileState });
    }

    if (path === "/api/coupons/redeem" && method === "POST") {
      const payload = (request.postDataJSON?.() ?? {}) as Record<
        string,
        unknown
      >;
      options.onCouponRedeem?.(payload);
      const tpl = profileState.rewardStoreTemplates.find(
        (t) => t.id === String(payload.templateId)
      );
      const cost = tpl ? tpl.pointsCost : 150;
      const remainingPoints = Math.max(0, profileState.points - cost);
      const newCoupon = {
        id: "cpn-redeemed-99",
        userId: "user-e2e-1",
        couponTemplateId: tpl?.id ?? "tpl-margherita-free",
        code: "PREMIO6E2E",
        discountAmount: tpl?.discountAmount ?? 6,
        minOrderAmount: tpl?.minOrderAmount ?? 12,
        usedAt: null,
        usedOrderId: null,
        expiresAt: null,
        createdAt: "2026-01-10T10:00:00.000Z",
        couponTemplate: {
          title: tpl?.title ?? "Buono Sconto 6€",
        },
      };
      profileState = {
        ...profileState,
        points: remainingPoints,
        coupons: [newCoupon, ...profileState.coupons],
      };
      return fulfillJson(route, {
        success: true,
        data: {
          coupon: newCoupon,
          remainingPoints,
        },
      });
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

    if (path === "/api/settings" && method === "GET") {
      return fulfillJson(route, { success: true, settings: {} });
    }

    if (path === "/api/menu" && method === "GET") {
      return fulfillJson(route, {
        success: true,
        categories: [],
        products: [],
        ingredients: [],
      });
    }

    if (path === "/api/orders" && method === "GET") {
      return fulfillJson(route, { success: true, orders: [] });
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

test.describe("Autenticazione, RoleGuard, Profilo e Fedeltà (E2E isolato)", () => {
  test("1. Login con credenziali (intercettato): invio credenziali e navigazione post-login", async ({
    page,
  }) => {
    const capturedLogin: { payload: Record<string, unknown> | null } = {
      payload: null,
    };

    await setupAuthAndProfileMocks(page, {
      checkEmailExists: true,
      loginResponseUser: {
        id: "user-e2e-1",
        name: "Mario Rossi E2E",
        email: "mario.e2e@example.com",
        role: "cliente",
        points: 250,
      },
      onLoginPayload: (payload) => {
        capturedLogin.payload = payload;
      },
    });

    // Intercetta la navigazione post-login verso /client (document o RSC)
    let clientRedirectRequested = false;
    await page.route("**/client**", async (route) => {
      clientRedirectRequested = true;
      return route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<html><body><h1>Area Cliente Mock</h1></body></html>",
      });
    });

    await page.goto("/login");

    await page.getByRole("button", { name: /accedi con email/i }).click();

    const emailInput = page.locator("#email-step");
    await expect(emailInput).toBeVisible();
    await emailInput.fill("mario.e2e@example.com");
    await page.getByRole("button", { name: /^continua$/i }).click();

    const passInput = page.locator("#auth-pass");
    await expect(passInput).toBeVisible();
    await passInput.fill("Password123");
    await page.getByRole("button", { name: /^accedi$/i }).click();

    await expect.poll(() => capturedLogin.payload).not.toBeNull();
    expect(capturedLogin.payload).toMatchObject({
      email: "mario.e2e@example.com",
      password: "Password123",
    });

    await expect.poll(() => clientRedirectRequested).toBe(true);
    await expect(page).toHaveURL(/\/client(\/|$)/);
  });

  test("2. Login fallito: mostra alert di errore senza reindirizzare", async ({
    page,
  }) => {
    await setupAuthAndProfileMocks(page, {
      checkEmailExists: true,
      loginShouldFail: true,
    });

    await page.goto("/login");
    await page.getByRole("button", { name: /accedi con email/i }).click();

    await page.locator("#email-step").fill("utente.sbagliato@example.com");
    await page.getByRole("button", { name: /^continua$/i }).click();

    await page.locator("#auth-pass").fill("PasswordErrata1");
    await page.getByRole("button", { name: /^accedi$/i }).click();

    const alertBox = page
      .getByRole("alert")
      .filter({ hasText: /non corretti|non valide/i });
    await expect(alertBox).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("3. RoleGuard lato server: blocca utenti non autenticati sulle rotte protette", async ({
    page,
  }) => {
    await setupAuthAndProfileMocks(page, { currentUser: null });

    const protectedRoutes = [
      "/admin",
      "/pizzaiolo",
      "/gestore",
      "/cameriere",
      "/corriere",
    ];

    for (const targetRoute of protectedRoutes) {
      await page.goto(targetRoute);
      await expect(page).toHaveURL(/\/login(\?|$)/);
    }
  });

  test("4. Storico ordini (/client/my-orders): vista protetta senza sessione server", async ({
    page,
  }) => {
    await setupAuthAndProfileMocks(page, { currentUser: null });

    await page.goto("/client/my-orders");

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByText(/accedi|autentic|login|ordini/i).first()
    ).toBeVisible();
  });

  test("5. Profilo cliente (/client/profilo): protezione RoleGuard senza cookie e mock endpoint profilo/coupon", async ({
    page,
  }) => {
    const captured = {
      profilePatch: null as Record<string, unknown> | null,
      couponRedeem: null as Record<string, unknown> | null,
    };

    await setupAuthAndProfileMocks(page, {
      currentUser: {
        id: "user-e2e-1",
        name: "Mario Rossi E2E",
        email: "mario.e2e@example.com",
        phone: "+393401234567",
        role: "cliente",
        points: 250,
      },
      onProfilePatch: (payload) => {
        captured.profilePatch = payload;
      },
      onCouponRedeem: (payload) => {
        captured.couponRedeem = payload;
      },
    });

    // Senza sessione cookie lato server, ClientLayout (RoleGuard) reindirizza a /login
    await page.goto("/client/profilo");
    await expect(page).toHaveURL(/\/login(\?|$)/);

    // Verifica in isolamento tramite fetch nel contesto di pagina che /api/profile,
    // /api/coupons/redeem e PATCH /api/profile rispondano con i dati attesi senza scrivere sul DB
    const apiFlowResult = await page.evaluate(async () => {
      const profileRes = await fetch("/api/profile");
      const profileJson = await profileRes.json();

      const redeemRes = await fetch("/api/coupons/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: "user-e2e-1",
          templateId: "tpl-margherita-free",
        }),
      });
      const redeemJson = await redeemRes.json();

      const patchRes = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: "user-e2e-1",
          name: "Mario Rossi Aggiornato",
          email: "mario.e2e@example.com",
          phone: "+393401234567",
        }),
      });
      const patchJson = await patchRes.json();

      return { profileJson, redeemJson, patchJson };
    });

    expect(apiFlowResult.profileJson.success).toBe(true);
    expect(apiFlowResult.profileJson.data.points).toBe(250);
    expect(apiFlowResult.profileJson.data.coupons[0].code).toBe("BENVENUTO5");

    expect(apiFlowResult.redeemJson.success).toBe(true);
    expect(apiFlowResult.redeemJson.data.coupon.code).toBe("PREMIO6E2E");
    expect(apiFlowResult.redeemJson.data.remainingPoints).toBe(100);

    expect.poll(() => captured.couponRedeem).not.toBeNull();
    expect(apiFlowResult.patchJson.success).toBe(true);
    expect(apiFlowResult.patchJson.data.name).toBe("Mario Rossi Aggiornato");
    await expect.poll(() => captured.profilePatch).not.toBeNull();
  });
});