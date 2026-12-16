//tests/integration/admin-discounts-flow.test.ts

import { NextRequest } from "next/server";
import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { prisma } from "../../src/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionUserId,
  hashPassword,
} from "../../src/lib/auth";
import {
  GET as getStaff,
  POST as createStaff,
} from "../../src/app/api/admin/staff/route";
import {
  PATCH as patchStaff,
  DELETE as deleteStaff,
} from "../../src/app/api/admin/staff/[id]/route";
import {
  GET as getAdminOwnerProfile,
  POST as createOwnerProfile,
  PATCH as patchOwnerProfile,
  DELETE as deleteOwnerProfile,
} from "../../src/app/api/admin/owner-profile/route";
import {
  GET as getOwnerProfileById,
  PATCH as patchOwnerProfileById,
  DELETE as deleteOwnerProfileById,
} from "../../src/app/api/admin/owner-profile/[id]/route";
import { GET as getPublicOwnerProfile } from "../../src/app/api/owner-profile/route";
import {
  GET as getProductDiscounts,
  POST as createProductDiscount,
} from "../../src/app/api/product-discounts/route";
import {
  PATCH as patchProductDiscount,
  DELETE as deleteProductDiscount,
} from "../../src/app/api/product-discounts/[id]/route";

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

const TEST_PREFIX = "int-adm-disc-";

async function setSessionCookie(userId: string | null) {
  if (!userId) {
    cookieJar.delete(SESSION_COOKIE_NAME);
    return;
  }
  cookieJar.set(SESSION_COOKIE_NAME, signSessionUserId(userId));
}

function makeNextRequest(
  url: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  body?: unknown
) {
  return new NextRequest(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("Integration Flow: Admin Staff, Owner Profile e Product Discounts", () => {
  const createdUserIds: string[] = [];
  const createdOwnerProfileIds: string[] = [];
  const createdDiscountIds: string[] = [];

  async function createTestUser(role: "admin" | "gestore" | "cliente") {
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const id = `${TEST_PREFIX}user-${unique}`;
    const user = await prisma.user.create({
      data: {
        id,
        name: `Adm ${role}`,
        email: `${id}@test.local`,
        passwordHash: hashPassword("AdminTestPass123!"),
        role,
        points: 0,
      },
    });
    createdUserIds.push(user.id);
    return user;
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    await setSessionCookie(null);
  });

  afterAll(async () => {
    await setSessionCookie(null);

    if (createdDiscountIds.length > 0) {
      await prisma.productDiscount.deleteMany({
        where: { id: { in: createdDiscountIds } },
      });
    }

    if (createdOwnerProfileIds.length > 0) {
      await prisma.ownerProfile.deleteMany({
        where: { id: { in: createdOwnerProfileIds } },
      });
    }

    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }

    await prisma.$disconnect();
  });

  it("1. Controllo accessi (401/403) su staff, admin/owner-profile e product-discounts", async () => {
    // Non autenticato -> 401
    expect((await getStaff()).status).toBe(401);
    expect((await getAdminOwnerProfile()).status).toBe(401);
    expect(
      (
        await createProductDiscount(
          makeNextRequest(
            "http://localhost:3000/api/product-discounts",
            "POST",
            {
              name: "Sconto Test",
              discountPercent: 10,
              targetType: "ALL",
            }
          )
        )
      ).status
    ).toBe(401);

    // Utente non admin -> 403
    const client = await createTestUser("cliente");
    await setSessionCookie(client.id);
    expect((await getStaff()).status).toBe(403);
    expect((await getAdminOwnerProfile()).status).toBe(403);
    expect(
      (
        await createProductDiscount(
          makeNextRequest(
            "http://localhost:3000/api/product-discounts",
            "POST",
            {
              name: "Sconto Test",
              discountPercent: 10,
              targetType: "ALL",
            }
          )
        )
      ).status
    ).toBe(403);
  });

  it("2. CRUD completo Admin Staff (creazione, conflitto duplicati, PATCH, GET e DELETE)", async () => {
    const admin = await createTestUser("admin");
    await setSessionCookie(admin.id);

    const stamp = `${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;
    const email = `${TEST_PREFIX}staff-${stamp}@test.local`;
    const phone = `+3934${stamp.slice(-8)}`;

    // Creazione membro staff -> 201
    const createRes = await createStaff(
      makeNextRequest("http://localhost:3000/api/admin/staff", "POST", {
        name: "Pizzaiolo Test",
        email,
        password: "StaffPassword123!",
        phone,
        role: "pizzaiolo",
      })
    );
    expect(createRes.status).toBe(201);
    const createJson = await createRes.json();
    expect(createJson.success).toBe(true);
    const memberId = String(createJson.member.id);
    createdUserIds.push(memberId);

    // Duplicato email -> 409
    const dupEmailRes = await createStaff(
      makeNextRequest("http://localhost:3000/api/admin/staff", "POST", {
        name: "Altro Staff",
        email,
        password: "StaffPassword123!",
        role: "cameriere",
      })
    );
    expect(dupEmailRes.status).toBe(409);

    // Duplicato telefono -> 409
    const dupPhoneRes = await createStaff(
      makeNextRequest("http://localhost:3000/api/admin/staff", "POST", {
        name: "Altro Staff Tel",
        email: `altro-${stamp}@test.local`,
        password: "StaffPassword123!",
        phone,
        role: "cameriere",
      })
    );
    expect(dupPhoneRes.status).toBe(409);

    // Aggiornamento ruolo e nome -> 200
    const patchRes = await patchStaff(
      makeNextRequest(
        `http://localhost:3000/api/admin/staff/${memberId}`,
        "PATCH",
        {
          name: "Gestore Aggiornato",
          role: "gestore",
        }
      ),
      { params: Promise.resolve({ id: memberId }) }
    );
    expect(patchRes.status).toBe(200);
    const patchJson = await patchRes.json();
    expect(patchJson.member.role).toBe("gestore");
    expect(patchJson.member.name).toBe("Gestore Aggiornato");

    // Lista staff contiene il membro aggiornato
    const listRes = await getStaff();
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(
      listJson.staff.some((m: { id: string }) => m.id === memberId)
    ).toBe(true);

    // Eliminazione membro staff -> 200
    const delRes = await deleteStaff(
      makeNextRequest(
        `http://localhost:3000/api/admin/staff/${memberId}`,
        "DELETE"
      ),
      { params: Promise.resolve({ id: memberId }) }
    );
    expect(delRes.status).toBe(200);
    const idx = createdUserIds.indexOf(memberId);
    if (idx !== -1) createdUserIds.splice(idx, 1);

    // Eliminazione ID inesistente -> 404
    const delNotFound = await deleteStaff(
      makeNextRequest(
        `http://localhost:3000/api/admin/staff/${memberId}`,
        "DELETE"
      ),
      { params: Promise.resolve({ id: memberId }) }
    );
    expect(delNotFound.status).toBe(404);
  });

  it("3. Owner Profile: endpoint pubblico /api/owner-profile e CRUD admin", async () => {
    // Endpoint pubblico accessibile senza cookie
    const publicRes = await getPublicOwnerProfile();
    expect(publicRes.status).toBe(200);
    const publicJson = await publicRes.json();
    expect(publicJson.success).toBe(true);
    if (publicJson.profile) {
      expect(publicJson.profile.firstName).toBeUndefined();
      expect(publicJson.profile.lastName).toBeUndefined();
    }

    const admin = await createTestUser("admin");
    await setSessionCookie(admin.id);

    const initialGet = await getAdminOwnerProfile();
    expect(initialGet.status).toBe(200);
    const initialJson = await initialGet.json();

    // Se esiste già un profilo nel DB, verifica le route /[id] senza alterare i dati esistenti
    if (initialJson.profile?.id) {
      const existingId = String(initialJson.profile.id);
      const getByIdRes = await getOwnerProfileById(
        makeNextRequest(
          `http://localhost:3000/api/admin/owner-profile/${existingId}`,
          "GET"
        ),
        { params: Promise.resolve({ id: existingId }) }
      );
      expect(getByIdRes.status).toBe(200);

      const patchByIdRes = await patchOwnerProfileById(
        makeNextRequest(
          `http://localhost:3000/api/admin/owner-profile/${existingId}`,
          "PATCH",
          { city: initialJson.profile.city || "Lecce" }
        ),
        { params: Promise.resolve({ id: existingId }) }
      );
      expect(patchByIdRes.status).toBe(200);
      return;
    }

    // Creazione profilo proprietario -> 201
    const createRes = await createOwnerProfile(
      makeNextRequest(
        "http://localhost:3000/api/admin/owner-profile",
        "POST",
        {
          firstName: "Luigi",
          lastName: "Bianchi",
          businessName: "Pizzeria Da Luigi S.r.l.",
          vatNumber: "IT01234567890",
          city: "Lecce",
          province: "LE",
        }
      )
    );
    expect(createRes.status).toBe(201);
    const createJson = await createRes.json();
    expect(createJson.success).toBe(true);
    const profileId = String(createJson.profile.id);
    createdOwnerProfileIds.push(profileId);

    // Verifica che l'endpoint pubblico esponga businessName/city ma non firstName/lastName
    await setSessionCookie(null);
    const publicAfterCreate = await (await getPublicOwnerProfile()).json();
    expect(publicAfterCreate.profile?.businessName).toBe(
      "Pizzeria Da Luigi S.r.l."
    );
    expect(publicAfterCreate.profile?.firstName).toBeUndefined();
    expect(publicAfterCreate.profile?.lastName).toBeUndefined();

    await setSessionCookie(admin.id);

    // Secondo POST sullo stesso singleton -> 409
    const dupRes = await createOwnerProfile(
      makeNextRequest(
        "http://localhost:3000/api/admin/owner-profile",
        "POST",
        {
          firstName: "Luigi",
          lastName: "Bianchi",
          businessName: "Duplicato",
        }
      )
    );
    expect(dupRes.status).toBe(409);

    // PATCH globale -> 200
    const patchRes = await patchOwnerProfile(
      makeNextRequest(
        "http://localhost:3000/api/admin/owner-profile",
        "PATCH",
        { city: "Taviano" }
      )
    );
    expect(patchRes.status).toBe(200);
    expect((await patchRes.json()).profile.city).toBe("Taviano");

    // GET e PATCH per [id] -> 200
    const getByIdRes = await getOwnerProfileById(
      makeNextRequest(
        `http://localhost:3000/api/admin/owner-profile/${profileId}`,
        "GET"
      ),
      { params: Promise.resolve({ id: profileId }) }
    );
    expect(getByIdRes.status).toBe(200);

    const patchByIdRes = await patchOwnerProfileById(
      makeNextRequest(
        `http://localhost:3000/api/admin/owner-profile/${profileId}`,
        "PATCH",
        { postalCode: "73057" }
      ),
      { params: Promise.resolve({ id: profileId }) }
    );
    expect(patchByIdRes.status).toBe(200);
    expect((await patchByIdRes.json()).profile.postalCode).toBe("73057");

    // DELETE per [id] -> 200
    const delByIdRes = await deleteOwnerProfileById(
      makeNextRequest(
        `http://localhost:3000/api/admin/owner-profile/${profileId}`,
        "DELETE"
      ),
      { params: Promise.resolve({ id: profileId }) }
    );
    expect(delByIdRes.status).toBe(200);
    const idx = createdOwnerProfileIds.indexOf(profileId);
    if (idx !== -1) createdOwnerProfileIds.splice(idx, 1);

    // DELETE globale quando non esiste più -> 404
    const delGlobalEmpty = await deleteOwnerProfile();
    expect(delGlobalEmpty.status).toBe(404);
  });

  it("4. CRUD Product Discounts (validazioni, creazione, elenco pubblico, PATCH e DELETE)", async () => {
    const admin = await createTestUser("admin");
    await setSessionCookie(admin.id);

    // targetType CATEGORY senza targetIds -> 400
    const badCatRes = await createProductDiscount(
      makeNextRequest("http://localhost:3000/api/product-discounts", "POST", {
        name: "Sconto Categoria Vuoto",
        discountPercent: 15,
        targetType: "CATEGORY",
        targetIds: [],
      })
    );
    expect(badCatRes.status).toBe(400);

    // Creazione sconto valido -> 201
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;
    const discountName = `${TEST_PREFIX}Promo ${stamp}`;
    const createRes = await createProductDiscount(
      makeNextRequest("http://localhost:3000/api/product-discounts", "POST", {
        name: discountName,
        discountPercent: 20,
        targetType: "ALL",
        daysOfWeek: [1, 3, 5],
        bannerText: "20% su tutto il menu!",
        isActive: true,
      })
    );
    expect(createRes.status).toBe(201);
    const createJson = await createRes.json();
    expect(createJson.success).toBe(true);
    const discountId = String(createJson.data.id);
    createdDiscountIds.push(discountId);

    // GET pubblico restituisce lo sconto creato
    await setSessionCookie(null);
    const listRes = await getProductDiscounts();
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(
      listJson.data.some(
        (d: { id: string; name: string }) =>
          d.id === discountId && d.name === discountName
      )
    ).toBe(true);

    // PATCH come admin -> disattiva e rinomina
    await setSessionCookie(admin.id);
    const patchRes = await patchProductDiscount(
      makeNextRequest(
        `http://localhost:3000/api/product-discounts/${discountId}`,
        "PATCH",
        {
          name: `${discountName} Aggiornato`,
          isActive: false,
        }
      ),
      { params: Promise.resolve({ id: discountId }) }
    );
    expect(patchRes.status).toBe(200);
    const patchJson = await patchRes.json();
    expect(patchJson.data.isActive).toBe(false);
    expect(patchJson.data.name).toBe(`${discountName} Aggiornato`);

    // DELETE -> 200
    const delRes = await deleteProductDiscount(
      makeNextRequest(
        `http://localhost:3000/api/product-discounts/${discountId}`,
        "DELETE"
      ),
      { params: Promise.resolve({ id: discountId }) }
    );
    expect(delRes.status).toBe(200);
    const idx = createdDiscountIds.indexOf(discountId);
    if (idx !== -1) createdDiscountIds.splice(idx, 1);
  });
});