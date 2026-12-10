import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mocks = vi.hoisted(() => {
  return {
    findFirst: vi.fn(),
    create: vi.fn(),
    hashPassword: vi.fn(),
    signSessionUserId: vi.fn(),
    normalizeEmail: vi.fn(),
    normalizePhone: vi.fn(),
    getPhoneLookupCandidates: vi.fn(),
    validateEmail: vi.fn(),
    validateName: vi.fn(),
    validatePassword: vi.fn(),
    validatePhone: vi.fn(),
  };
});

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    user: {
      findFirst: mocks.findFirst,
      create: mocks.create,
    },
  },
}));

vi.mock("../../src/lib/auth", () => ({
  SESSION_COOKIE_NAME: "pizzeria_session",
  hashPassword: mocks.hashPassword,
  signSessionUserId: mocks.signSessionUserId,
}));

vi.mock("../../src/lib/validation", () => ({
  normalizeEmail: mocks.normalizeEmail,
  normalizePhone: mocks.normalizePhone,
  getPhoneLookupCandidates: mocks.getPhoneLookupCandidates,
  validateEmail: mocks.validateEmail,
  validateName: mocks.validateName,
  validatePassword: mocks.validatePassword,
  validatePhone: mocks.validatePhone,
}));

import {
  POST,
  resetRegisterRateLimitStore,
} from "../../src/app/api/auth/register/route";

function makeReq(body?: unknown, ip = "192.168.10.1") {
  return new Request("http://localhost:3000/api/auth/register", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body:
      body !== undefined
        ? typeof body === "string"
          ? body
          : JSON.stringify(body)
        : undefined,
  });
}

describe("API /api/auth/register", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRegisterRateLimitStore();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("SESSION_COOKIE_DOMAIN", "");
    mocks.normalizeEmail.mockImplementation((v: string) => v.trim().toLowerCase());
    mocks.normalizePhone.mockImplementation((v: string) =>
      v.trim().replace(/[\s()-]/g, "")
    );
    mocks.getPhoneLookupCandidates.mockImplementation((v: string) => [v.trim()]);
    mocks.validateName.mockReturnValue({ valid: true });
    mocks.validateEmail.mockReturnValue({ valid: true });
    mocks.validatePhone.mockReturnValue({ valid: true });
    mocks.validatePassword.mockReturnValue({ valid: true });
    mocks.hashPassword.mockReturnValue("hashed-pw-123");
    mocks.signSessionUserId.mockReturnValue("signed-reg-session");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("rifiuta JSON non valido, array, campi mancanti e validazioni fallite (400)", async () => {
    expect((await POST(makeReq("{bad"))).status).toBe(400);
    expect((await POST(makeReq(["arr"]))).status).toBe(400);
    expect(
      (
        await POST(
          makeReq({ email: "mario@test.it", password: "Password123!", phone: "+393331234567" })
        )
      ).status
    ).toBe(400);

    mocks.validatePassword.mockReturnValueOnce({
      valid: false,
      error: "Password troppo debole.",
    });
    const weakPwRes = await POST(
      makeReq({
        name: "Mario Rossi",
        email: "mario@test.it",
        password: "123",
        phone: "+393331234567",
      })
    );
    expect(weakPwRes.status).toBe(400);
    expect(await weakPwRes.json()).toEqual({
      success: false,
      error: "Password troppo debole.",
    });
  });

  it("restituisce 409 su email o telefono già esistenti", async () => {
    mocks.findFirst.mockResolvedValueOnce({ id: "u-existing-email" });
    const dupEmailRes = await POST(
      makeReq({
        name: "Mario Rossi",
        email: "mario@test.it",
        password: "Password123!",
        phone: "+393331234567",
      })
    );
    expect(dupEmailRes.status).toBe(409);
    expect(await dupEmailRes.json()).toEqual({
      success: false,
      error: "Esiste già un account con questa email.",
      field: "email",
    });

    mocks.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "u-existing-phone" });
    const dupPhoneRes = await POST(
      makeReq({
        name: "Mario Rossi",
        email: "nuovo@test.it",
        password: "Password123!",
        phone: "+39 333 123 4567",
      })
    );
    expect(dupPhoneRes.status).toBe(409);
    expect(await dupPhoneRes.json()).toEqual({
      success: false,
      error:
        "Questo numero di telefono è già associato a un altro account.",
      field: "phone",
    });
  });

  it("crea un nuovo cliente con ruolo forzato a cliente, imposta cookie e restituisce 201", async () => {
    mocks.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    const createdUser = {
      id: "u-new-1",
      name: "Chiara Ferri",
      email: "chiara@test.it",
      role: "cliente",
      phone: "+393334445566",
      points: 0,
      lastOrderAt: null,
      createdAt: "2026-12-03T16:00:00.000Z",
    };
    mocks.create.mockResolvedValueOnce(createdUser);

    const res = await POST(
      makeReq({
        name: "Chiara Ferri",
        email: "  CHIARA@TEST.IT ",
        password: "Password123!",
        phone: "+39 333 444 5566",
        role: "admin",
      })
    );

    expect(res.status).toBe(201);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ success: true, user: createdUser });
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          role: "cliente",
          points: 0,
          email: "chiara@test.it",
          phone: "+393334445566",
        }),
      })
    );
    expect(res.cookies.get("pizzeria_session")?.value).toBe(
      "signed-reg-session"
    );
    expect(res.cookies.get("pizzeria_session")?.httpOnly).toBe(true);
  });

  it("blocca con 429 dopo troppi tentativi di registrazione dallo stesso IP", async () => {
    mocks.findFirst.mockResolvedValue(null);
    mocks.create.mockResolvedValue({
      id: "u-rate",
      name: "Test",
      email: "t@test.it",
      role: "cliente",
      phone: "+393331234567",
      points: 0,
      lastOrderAt: null,
      createdAt: "2026-12-03T16:00:00.000Z",
    });

    for (let i = 0; i < 10; i++) {
      const r = await POST(
        makeReq(
          {
            name: "Mario",
            email: `m${i}@test.it`,
            password: "Password123!",
            phone: "+393331234567",
          },
          "192.168.10.99"
        )
      );
      expect(r.status).toBe(201);
    }

    const blockedRes = await POST(
      makeReq(
        {
          name: "Mario",
          email: "extra@test.it",
          password: "Password123!",
          phone: "+393331234567",
        },
        "192.168.10.99"
      )
    );
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers.get("Retry-After")).toBeTruthy();
  });

  it("gestisce P2002 e nasconde dettagli interni su errore 500", async () => {
    mocks.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    mocks.create.mockRejectedValueOnce({
      code: "P2002",
      meta: { target: ["email"] },
    });

    const p2002Res = await POST(
      makeReq({
        name: "Mario",
        email: "race@test.it",
        password: "Password123!",
        phone: "+393331234567",
      })
    );
    expect(p2002Res.status).toBe(409);

    mocks.findFirst.mockRejectedValueOnce(new Error("DB error"));
    const errRes = await POST(
      makeReq({
        name: "Mario",
        email: "err@test.it",
        password: "Password123!",
        phone: "+393331234567",
      })
    );
    expect(errRes.status).toBe(500);
    expect(await errRes.json()).toEqual({
      success: false,
      error: "Errore durante la registrazione",
    });
  });
});