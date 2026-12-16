//tests/integration/schedule-settings-flow.test.ts

import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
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
import { getDayData } from "../../src/util/calendarUtils";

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

const TEST_USER_PREFIX = "int-sched-user-";

function getRomeDateStr(offsetDays = 0): string {
  const target = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(target);
}

async function setSessionCookie(userId: string | null) {
  if (!userId) {
    cookieJar.delete(SESSION_COOKIE_NAME);
    return;
  }
  cookieJar.set(SESSION_COOKIE_NAME, signSessionUserId(userId));
}

function makeJsonRequest(url: string, method: "POST", body: unknown) {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeFormRequest(url: string, fields: Record<string, string>) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    formData.append(key, value);
  }
  return new Request(url, {
    method: "POST",
    body: formData,
  });
}

describe("Integration Flow: Impostazioni, Calendario Eccezioni e Dati Generali", () => {
  const createdUserIds: string[] = [];
  const createdSettingKeys: string[] = [];
  const createdExceptionDates: string[] = [];
  let createdRestaurantInfoId: number | null = null;
  let previousRestaurantInfo: Awaited<
    ReturnType<typeof prisma.restaurantInfo.findFirst>
  > = null;

  async function createTestUser(role: "admin" | "cliente") {
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const id = `${TEST_USER_PREFIX}${unique}`;
    const user = await prisma.user.create({
      data: {
        id,
        name: `Sched ${role}`,
        email: `${id}@test.local`,
        passwordHash: hashPassword("SchedTestPass123!"),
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

    if (createdExceptionDates.length > 0) {
      await prisma.calendar_exception.deleteMany({
        where: { date: { in: createdExceptionDates } },
      });
    }

    if (createdSettingKeys.length > 0) {
      await prisma.setting.deleteMany({
        where: { key: { in: createdSettingKeys } },
      });
    }

    if (createdRestaurantInfoId !== null) {
      await prisma.restaurantInfo.deleteMany({
        where: { id: createdRestaurantInfoId },
      });
      if (previousRestaurantInfo) {
        const { id: _oldId, ...rest } = previousRestaurantInfo;
        await prisma.restaurantInfo.create({ data: rest });
      }
    }

    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }

    await prisma.$disconnect();
  });

  it("1. Settings: salva e legge impostazioni e orari settimanali, rifiuta JSON schedule non valido e blocca non-admin", async () => {
    const client = await createTestUser("cliente");
    const admin = await createTestUser("admin");

    // Utente non admin -> 403
    await setSessionCookie(client.id);
    const forbiddenRes = await postSettings(
      makeJsonRequest("http://localhost:3000/api/settings", "POST", {
        points_per_euro: "10",
      })
    );
    expect(forbiddenRes.status).toBe(403);

    // Admin salva configurazione oraria valida
    await setSessionCookie(admin.id);
    const scheduleKey = "schedule_tuesday";
    createdSettingKeys.push(scheduleKey);
    const validSchedule = JSON.stringify({
      hasLunch: false,
      lunchOpen: "12:00",
      lunchClose: "15:00",
      hasDinner: true,
      dinnerOpen: "18:30",
      dinnerClose: "23:30",
    });

    const saveRes = await postSettings(
      makeJsonRequest("http://localhost:3000/api/settings", "POST", {
        [scheduleKey]: validSchedule,
      })
    );
    expect(saveRes.status).toBe(200);

    const readRes = await getSettings();
    expect(readRes.status).toBe(200);
    const readJson = await readRes.json();
    expect(readJson.success).toBe(true);
    expect(readJson.settings[scheduleKey]).toBe(validSchedule);

    // JSON non valido su chiave schedule_* -> 400
    const badJsonRes = await postSettings(
      makeJsonRequest("http://localhost:3000/api/settings", "POST", {
        [scheduleKey]: "{non-json",
      })
    );
    expect(badJsonRes.status).toBe(400);
  });

  it("2. Calendar: crea eccezione di chiusura, valida orari, legge da oggi in poi e integra con getDayData", async () => {
    const admin = await createTestUser("admin");
    await setSessionCookie(admin.id);

    // Orario pranzo con chiusura precedente all'apertura -> 400
    const invalidTimeRes = await postCalendar(
      makeJsonRequest("http://localhost:3000/api/calendar", "POST", {
        date: getRomeDateStr(2),
        isClosed: false,
        hasLunch: true,
        lunchOpen: "15:00",
        lunchClose: "12:00",
        hasDinner: false,
      })
    );
    expect(invalidTimeRes.status).toBe(400);

    // Eccezione di chiusura totale su data futura: deve forzare hasLunch=false e hasDinner=false
    const targetDate = getRomeDateStr(3);
    createdExceptionDates.push(targetDate);

    const closedRes = await postCalendar(
      makeJsonRequest("http://localhost:3000/api/calendar", "POST", {
        date: targetDate,
        isClosed: true,
        hasLunch: true,
        lunchOpen: "12:00",
        lunchClose: "14:00",
        hasDinner: true,
        dinnerOpen: "19:00",
        dinnerClose: "22:30",
        reason: "Riposo straordinario",
      })
    );
    expect(closedRes.status).toBe(200);
    const closedJson = await closedRes.json();
    expect(closedJson.success).toBe(true);
    expect(closedJson.exception.isClosed).toBe(true);
    expect(closedJson.exception.hasLunch).toBe(false);
    expect(closedJson.exception.hasDinner).toBe(false);

    const listRes = await getCalendar();
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(
      listJson.exceptions.some((e: { date: string }) => e.date === targetDate)
    ).toBe(true);

    // Verifica helper getDayData con l'eccezione salvata
    const dayData = getDayData(targetDate, 4, listJson.exceptions, {});
    expect(dayData.isClosed).toBe(true);
    expect(dayData.reason).toBe("Riposo straordinario");
  });

  it("3. General: salva e recupera informazioni del locale, rifiuta URL non valido", async () => {
    const admin = await createTestUser("admin");
    await setSessionCookie(admin.id);

    previousRestaurantInfo = await prisma.restaurantInfo.findFirst();

   // URL privato/locale bloccato -> 400
    const badUrlRes = await postGeneral(
      makeFormRequest("http://localhost:3000/api/general", {
        restaurantName: "Pizzeria Test",
        webAppUrl: "http://192.168.1.10/menu",
      })
    );
    expect(badUrlRes.status).toBe(400);

    // Salvataggio dati validi senza generazione QR esterna (nessun webAppUrl)
    const stamp = Date.now();
    const okRes = await postGeneral(
      makeFormRequest("http://localhost:3000/api/general", {
        restaurantName: `Pizzeria Integration ${stamp}`,
        address: "Via Prova 1, Taviano",
        phone: "+390833000000",
        email: "info@pizzeriatest.local",
        title: "Benvenuti",
        subtitle: "Forno a legna",
        description: "Test integrazione dati generali",
      })
    );
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.success).toBe(true);
    expect(okJson.data.restaurantName).toBe(`Pizzeria Integration ${stamp}`);
    if (!previousRestaurantInfo && okJson.data?.id) {
      createdRestaurantInfoId = Number(okJson.data.id);
    }

    const getRes = await getGeneral();
    expect(getRes.status).toBe(200);
    const getJson = await getRes.json();
    expect(getJson.restaurantName).toBe(`Pizzeria Integration ${stamp}`);
  });
});