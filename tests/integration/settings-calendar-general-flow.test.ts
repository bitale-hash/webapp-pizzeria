//tests/integration/settings-calendar-general-flow.test.ts


import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from "vitest";
import { prisma } from "../../src/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionUserId,
  hashPassword,
} from "../../src/lib/auth";
import {
  GET as getSettings,
  POST as postSettings,
} from "../../src/app/api/settings/route";
import {
  GET as getCalendar,
  POST as postCalendar,
} from "../../src/app/api/calendar/route";
import {
  GET as getGeneral,
  POST as postGeneral,
} from "../../src/app/api/general/route";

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

vi.mock("../../src/lib/storage", () => ({
  uploadFileToStorage: vi.fn(async () => "https://example.test/mock-upload.png"),
  uploadBufferToStorage: vi.fn(async () => "https://example.test/mock-qr.png"),
}));

const TEST_PREFIX = "int-scg-";

async function setSessionCookie(userId: string | null) {
  if (!userId) {
    cookieJar.delete(SESSION_COOKIE_NAME);
    return;
  }
  cookieJar.set(SESSION_COOKIE_NAME, signSessionUserId(userId));
}

function makeFormData(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    fd.set(k, v);
  }
  return fd;
}

describe("Integration Flow: Settings, Calendar e General Info", () => {
  const createdUserIds: string[] = [];
  const createdSettingKeys: string[] = [];
  const createdCalendarDates: string[] = [];
  let createdRestaurantInfoId: string | number | null = null;
  let hadInitialRestaurantInfo = false;
  let initialRestaurantInfoSnapshot: Record<string, unknown> | null = null;

  const originalFetch = globalThis.fetch;

  async function createTestUser(role: "admin" | "cliente") {
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const id = `${TEST_PREFIX}user-${unique}`;
    const user = await prisma.user.create({
      data: {
        id,
        name: `SCG ${role}`,
        email: `${id}@test.local`,
        passwordHash: hashPassword("ScgTestPass123!"),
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

  afterEach(async () => {
    globalThis.fetch = originalFetch;
  });

  afterAll(async () => {
    globalThis.fetch = originalFetch;
    await setSessionCookie(null);

    if (createdSettingKeys.length > 0) {
      await prisma.setting.deleteMany({
        where: { key: { in: createdSettingKeys } },
      });
    }

    if (createdCalendarDates.length > 0) {
      await prisma.calendar_exception.deleteMany({
        where: { date: { in: createdCalendarDates } },
      });
    }

    if (createdRestaurantInfoId !== null) {
      await prisma.restaurantInfo.deleteMany({
        where: { id: createdRestaurantInfoId as never },
      });
    } else if (hadInitialRestaurantInfo && initialRestaurantInfoSnapshot) {
      const { id, createdAt, updatedAt, ...rest } = initialRestaurantInfoSnapshot;
      if (id !== undefined) {
        await prisma.restaurantInfo.update({
          where: { id: id as never },
          data: rest as never,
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

  it("1. Controllo permessi (401/403) su POST settings, calendar e general", async () => {
    expect(
      (
        await postSettings(
          new Request("http://localhost:3000/api/settings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ test_key: "val" }),
          })
        )
      ).status
    ).toBe(401);

    expect(
      (
        await postCalendar(
          new Request("http://localhost:3000/api/calendar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ date: "2027-06-15", isClosed: true }),
          })
        )
      ).status
    ).toBe(401);

    expect(
      (
        await postGeneral(
          new Request("http://localhost:3000/api/general", {
            method: "POST",
            body: makeFormData({ restaurantName: "Test" }),
          })
        )
      ).status
    ).toBe(401);

    const client = await createTestUser("cliente");
    await setSessionCookie(client.id);

    expect(
      (
        await postSettings(
          new Request("http://localhost:3000/api/settings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ test_key: "val" }),
          })
        )
      ).status
    ).toBe(403);

    expect(
      (
        await postCalendar(
          new Request("http://localhost:3000/api/calendar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ date: "2027-06-15", isClosed: true }),
          })
        )
      ).status
    ).toBe(403);

    expect(
      (
        await postGeneral(
          new Request("http://localhost:3000/api/general", {
            method: "POST",
            body: makeFormData({ restaurantName: "Test" }),
          })
        )
      ).status
    ).toBe(403);
  });

  it("2. Settings (/api/settings): validazione schedule JSON, upsert e lettura GET", async () => {
    const admin = await createTestUser("admin");
    await setSessionCookie(admin.id);

    // schedule_* con JSON non valido -> 400
    const badSchedule = await postSettings(
      new Request("http://localhost:3000/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schedule_monday: "{invalid-json" }),
      })
    );
    expect(badSchedule.status).toBe(400);

    const stamp = `${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;
    const key1 = `${TEST_PREFIX}setting_a_${stamp}`;
    const key2 = `${TEST_PREFIX}schedule_${stamp}`;
    createdSettingKeys.push(key1, key2);

    const saveRes = await postSettings(
      new Request("http://localhost:3000/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          [key1]: "attivo",
          [key2]: JSON.stringify({ open: "18:30", close: "23:00" }),
        }),
      })
    );
    expect(saveRes.status).toBe(200);

    const getRes = await getSettings();
    expect(getRes.status).toBe(200);
    const getJson = await getRes.json();
    expect(getJson.success).toBe(true);
    expect(getJson.settings[key1]).toBe("attivo");
    expect(getJson.settings[key2]).toBe('{"open":"18:30","close":"23:00"}');
  });

  it("3. Calendar (/api/calendar): validazione orari e upsert eccezioni futuro", async () => {
    const admin = await createTestUser("admin");
    await setSessionCookie(admin.id);

    // Orario pranzo con chiusura prima dell'apertura -> 400
    const invalidTimesRes = await postCalendar(
      new Request("http://localhost:3000/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: "2027-07-10",
          isClosed: false,
          hasLunch: true,
          lunchOpen: "14:00",
          lunchClose: "12:00",
        }),
      })
    );
    expect(invalidTimesRes.status).toBe(400);

    // Eccezione valida su data futura (2099-12-25)
    const futureDate = "2099-12-25";
    createdCalendarDates.push(futureDate);

    const okRes = await postCalendar(
      new Request("http://localhost:3000/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: futureDate,
          isClosed: true,
          reason: "Chiusura festiva test",
        }),
      })
    );
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.success).toBe(true);
    expect(okJson.exception.date).toBe(futureDate);
    expect(okJson.exception.isClosed).toBe(true);

    // GET pubblico include le eccezioni da oggi in poi
    await setSessionCookie(null);
    const listRes = await getCalendar();
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.success).toBe(true);
    expect(
      listJson.exceptions.some((e: { date: string }) => e.date === futureDate)
    ).toBe(true);
  });

  it("4. General (/api/general): validazione URL/email e salvataggio/lettura dati locale", async () => {
    const existingBefore = await prisma.restaurantInfo.findFirst();
    if (existingBefore) {
      hadInitialRestaurantInfo = true;
      initialRestaurantInfoSnapshot = { ...(existingBefore as Record<string, unknown>) };
    }

    const admin = await createTestUser("admin");
    await setSessionCookie(admin.id);

    // Email non valida -> 400
    const badEmailRes = await postGeneral(
      new Request("http://localhost:3000/api/general", {
        method: "POST",
        body: makeFormData({
          restaurantName: "Pizzeria Test",
          email: "email-non-valida",
        }),
      })
    );
    expect(badEmailRes.status).toBe(400);

    // Hostname privato/bloccato in webAppUrl -> 400
    const badUrlRes = await postGeneral(
      new Request("http://localhost:3000/api/general", {
        method: "POST",
        body: makeFormData({
          restaurantName: "Pizzeria Test",
          webAppUrl: "http://169.254.169.254/latest/meta-data",
        }),
      })
    );
    expect(badUrlRes.status).toBe(400);

    // Mock fetch per eventuale QR code
    globalThis.fetch = vi.fn(async () => {
      const pngBytes = new Uint8Array([137, 80, 78, 71]);
      return new Response(pngBytes, {
        status: 200,
        headers: { "Content-Type": "image/png" },
      });
    }) as typeof fetch;

    const stamp = `${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;
    const saveRes = await postGeneral(
      new Request("http://localhost:3000/api/general", {
        method: "POST",
        body: makeFormData({
          restaurantName: `${TEST_PREFIX}Pizzeria ${stamp}`,
          address: "Via Roma 10, Taviano",
          phone: "+390833000000",
          email: `info-${stamp}@test.local`,
          title: "Benvenuti",
          webAppUrl: "https://pizzeria-test.example.com",
        }),
      })
    );
    expect(saveRes.status).toBe(200);
    const saveJson = await saveRes.json();
    expect(saveJson.success).toBe(true);
    expect(saveJson.data.restaurantName).toBe(`${TEST_PREFIX}Pizzeria ${stamp}`);
    if (!existingBefore && saveJson.data?.id !== undefined) {
      createdRestaurantInfoId = saveJson.data.id;
    }

    await setSessionCookie(null);
    const getRes = await getGeneral();
    expect(getRes.status).toBe(200);
    const getJson = await getRes.json();
    expect(getJson.restaurantName).toBe(`${TEST_PREFIX}Pizzeria ${stamp}`);
  });
});