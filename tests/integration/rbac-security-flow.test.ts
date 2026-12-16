//tests/integration/rbac-security-flow.test.ts

import { NextRequest } from "next/server";
import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { prisma } from "../../src/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionUserId,
  hashPassword,
} from "../../src/lib/auth";
import { GET as getStaff } from "../../src/app/api/admin/staff/route";
import { GET as getAdminOwnerProfile } from "../../src/app/api/admin/owner-profile/route";
import { POST as createProductDiscount } from "../../src/app/api/product-discounts/route";
import { GET as getFinancialSummary } from "../../src/app/api/stats/financial-summary/route";
import { GET as getIngredientConsumption } from "../../src/app/api/stats/ingredient-consumption/route";
import { GET as getTopProducts } from "../../src/app/api/stats/top-products/route";
import { GET as getMenu } from "../../src/app/api/menu/route";
import { POST as calculateDistanceAi } from "../../src/app/api/calculate-distance-ai/route";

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

const TEST_PREFIX = "int-rbac-";
const ALL_ROLES = [
  "cliente",
  "cameriere",
  "pizzaiolo",
  "gestore",
  "corriere",
  "admin",
] as const;

type RoleName = (typeof ALL_ROLES)[number];

async function setSessionCookie(userId: string | null) {
  if (!userId) {
    cookieJar.delete(SESSION_COOKIE_NAME);
    return;
  }
  cookieJar.set(SESSION_COOKIE_NAME, signSessionUserId(userId));
}

describe("Integration Flow: Matrice RBAC Trasversale sulle Route API", () => {
  const createdUserIds: string[] = [];
  const usersByRole = new Map<RoleName, { id: string; role: string }>();

  async function ensureRoleUsers() {
    for (const role of ALL_ROLES) {
      if (usersByRole.has(role)) continue;
      const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const id = `${TEST_PREFIX}${role}-${unique}`;
      const created = await prisma.user.create({
        data: {
          id,
          name: `RBAC ${role}`,
          email: `${id}@test.local`,
          passwordHash: hashPassword("RbacTestPass123!"),
          role,
          points: 0,
        },
        select: { id: true, role: true },
      });
      createdUserIds.push(created.id);
      usersByRole.set(role, created);
    }
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    await setSessionCookie(null);
  });

  afterAll(async () => {
    await setSessionCookie(null);
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    await prisma.$disconnect();
  });

  it("1. Utente non autenticato riceve 401 sulle route protette", async () => {
    await setSessionCookie(null);

    expect((await getStaff()).status).toBe(401);
    expect((await getAdminOwnerProfile()).status).toBe(401);
    expect(
      (
        await createProductDiscount(
          new NextRequest("http://localhost:3000/api/product-discounts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: "Test RBAC",
              discountPercent: 10,
              targetType: "ALL",
            }),
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await getFinancialSummary(
          new Request("http://localhost:3000/api/stats/financial-summary")
        )
      ).status
    ).toBe(401);
    expect(
      (
        await getIngredientConsumption(
          new Request("http://localhost:3000/api/stats/ingredient-consumption")
        )
      ).status
    ).toBe(401);
    expect(
      (
        await getTopProducts(
          new Request("http://localhost:3000/api/stats/top-products")
        )
      ).status
    ).toBe(401);
    expect((await getMenu()).status).toBe(401);
    expect(
      (
        await calculateDistanceAi(
          new Request("http://localhost:3000/api/calculate-distance-ai", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              origin: "Via Roma 1, Taviano",
              destination: "Via Corso 2, Gallipoli",
            }),
          })
        )
      ).status
    ).toBe(401);
  });

  it("2. Matrice ruoli su route solo-admin (/api/admin/staff, /api/admin/owner-profile, stats finanziarie/top)", async () => {
    await ensureRoleUsers();

    const adminOnlyRoutes: Array<{
      name: string;
      run: () => Promise<Response>;
    }> = [
      { name: "GET /api/admin/staff", run: () => getStaff() },
      {
        name: "GET /api/admin/owner-profile",
        run: () => getAdminOwnerProfile(),
      },
      {
        name: "GET /api/stats/financial-summary",
        run: () =>
          getFinancialSummary(
            new Request("http://localhost:3000/api/stats/financial-summary")
          ),
      },
      {
        name: "GET /api/stats/top-products",
        run: () =>
          getTopProducts(
            new Request("http://localhost:3000/api/stats/top-products")
          ),
      },
    ];

    for (const role of ALL_ROLES) {
      const user = usersByRole.get(role)!;
      await setSessionCookie(user.id);

      for (const endpoint of adminOnlyRoutes) {
        const res = await endpoint.run();
        if (role === "admin") {
          expect(res.status, `${endpoint.name} per admin`).toBe(200);
        } else {
          expect(res.status, `${endpoint.name} per ${role}`).toBe(403);
        }
      }
    }
  });

  it("3. Matrice ruoli su route multi-ruolo (/api/stats/ingredient-consumption, /api/menu, /api/calculate-distance-ai)", async () => {
    await ensureRoleUsers();

    const allowedIngredientConsumption = new Set<RoleName>(["admin", "gestore"]);
    const allowedMenu = new Set<RoleName>([
      "cliente",
      "cameriere",
      "gestore",
      "admin",
    ]);
    const allowedDistance = new Set<RoleName>(["admin", "corriere", "cliente"]);

    for (const role of ALL_ROLES) {
      const user = usersByRole.get(role)!;
      await setSessionCookie(user.id);

      const ingRes = await getIngredientConsumption(
        new Request("http://localhost:3000/api/stats/ingredient-consumption")
      );
      expect(
        ingRes.status,
        `/api/stats/ingredient-consumption per ${role}`
      ).toBe(allowedIngredientConsumption.has(role) ? 200 : 403);

      const menuRes = await getMenu();
      expect(menuRes.status, `/api/menu per ${role}`).toBe(
        allowedMenu.has(role) ? 200 : 403
      );

      const distRes = await calculateDistanceAi(
        new Request("http://localhost:3000/api/calculate-distance-ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            origin: "Indirizzo Test A",
            destination: "Indirizzo Test B",
          }),
        })
      );
      expect(distRes.status, `/api/calculate-distance-ai per ${role}`).toBe(
        allowedDistance.has(role) ? 200 : 403
      );
    }
  });
});