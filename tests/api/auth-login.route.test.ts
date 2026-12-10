//tests/api/auth-login.route.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mocks = vi.hoisted(() => {
  return {
    findFirst: vi.fn(),
    verifyPassword: vi.fn(),
    signSessionUserId: vi.fn(),
    normalizeEmail: vi.fn(),
    normalizePhone: vi.fn(),
    getPhoneLookupCandidates: vi.fn(),
    validateEmail: vi.fn(),
    validatePhone: vi.fn(),
  };
});

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    user: {
      findFirst: mocks.findFirst,
    },
  },
}));

vi.mock("../../src/lib/auth", () => ({
  SESSION_COOKIE_NAME: "pizzeria_session",
  verifyPassword: mocks.verifyPassword,
  signSessionUserId: mocks.signSessionUserId,
}));

vi.mock("../../src/lib/validation", () => ({
  normalizeEmail: mocks.normalizeEmail,
  normalizePhone: mocks.normalizePhone,
  getPhoneLookupCandidates: mocks.getPhoneLookupCandidates,
  validateEmail: mocks.validateEmail,
  validatePhone: mocks.validatePhone,
}));

import { POST, resetLoginRateLimitStore } from "../../src/app/api/auth/login/route";

function makeReq(body?: unknown, extraHeaders?: Record<string, string>) {
  return new Request("http://localhost:3000/api/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": "192.168.1.50",
      ...extraHeaders,
    },
    body:
      body !== undefined
        ? typeof body === "string"
          ? body
          : JSON.stringify(body)
        : undefined,
  });
}

describe("API /api/auth/login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetLoginRateLimitStore();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("NODE_ENV", "test");
    mocks.normalizeEmail.mockImplementation((v: string) => v.trim().toLowerCase());
    mocks.normalizePhone.mockImplementation((v: string) =>
      v.trim().replace(/[\s()-]/g, "")
    );
    mocks.getPhoneLookupCandidates.mockImplementation((v: string) => [v.trim()]);
    mocks.validateEmail.mockReturnValue({ valid: true });
    mocks.validatePhone.mockReturnValue({ valid: true });
    mocks.verifyPassword.mockReturnValue(true);
    mocks.signSessionUserId.mockReturnValue("signed-session-token");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("rifiuta JSON non valido, array, non-oggetto, campi mancanti e email non valida (400)", async () => {
    expect((await POST(makeReq("{bad"))).status).toBe(400);
    expect((await POST(makeReq(["arr"]))).status).toBe(400);
    expect((await POST(makeReq("testo"))).status).toBe(400);
    expect((await POST(makeReq({ email: "a@b.it" }))).status).toBe(400);
    expect((await POST(makeReq({ password: "123" }))).status).toBe(400);

    mocks.validateEmail.mockReturnValueOnce({
      valid: false,
      error: "Formato email non valido.",
    });
    const badEmailRes = await POST(
      makeReq({ email: "non-una-email@", password: "Password123!" })
    );
    expect(badEmailRes.status).toBe(400);
    expect(await badEmailRes.json()).toEqual({
      success: false,
      error: "Formato email non valido.",
    });
  });

  it("restituisce 401 se l'utente non esiste, non ha passwordHash o la password è errata", async () => {
    mocks.findFirst.mockResolvedValueOnce(null);
    const noUserRes = await POST(
      makeReq({ email: "inesistente@pizzeria.it", password: "Password123!" })
    );
    expect(noUserRes.status).toBe(401);
    expect(await noUserRes.json()).toEqual({
      success: false,
      error: "Credenziali non corrette.",
    });

    mocks.findFirst.mockResolvedValueOnce({
      id: "u-google-only",
      name: "Cliente Google",
      email: "google@pizzeria.it",
      passwordHash: "",
      role: "cliente",
      phone: null,
      points: 0,
      lastOrderAt: null,
      createdAt: "2026-12-03T16:00:00.000Z",
    });
    const noHashRes = await POST(
      makeReq({ email: "google@pizzeria.it", password: "Password123!" })
    );
    expect(noHashRes.status).toBe(401);

    mocks.findFirst.mockResolvedValueOnce({
      id: "u-1",
      name: "Mario Rossi",
      email: "mario@pizzeria.it",
      passwordHash: "hashed-pw",
      role: "cameriere",
      phone: "+393330001122",
      points: 0,
      lastOrderAt: null,
      createdAt: "2026-12-03T16:00:00.000Z",
    });
    mocks.verifyPassword.mockReturnValueOnce(false);
    const wrongPwRes = await POST(
      makeReq({ email: "mario@pizzeria.it", password: "Sbagliata!" })
    );
    expect(wrongPwRes.status).toBe(401);
  });

  it("blocca temporaneamente con 429 dopo 5 tentativi falliti consecutivi (anti-brute force)", async () => {
    mocks.findFirst.mockResolvedValue({
      id: "u-admin",
      name: "Admin Locale",
      email: "admin@pizzeria.it",
      passwordHash: "hashed-pw",
      role: "admin",
      phone: null,
      points: 0,
      lastOrderAt: null,
      createdAt: "2026-12-03T16:00:00.000Z",
    });
    mocks.verifyPassword.mockReturnValue(false);

    for (let i = 0; i < 4; i++) {
      const res = await POST(
        makeReq({ email: "admin@pizzeria.it", password: "wrong-password" })
      );
      expect(res.status).toBe(401);
    }

    const fifthRes = await POST(
      makeReq({ email: "admin@pizzeria.it", password: "wrong-password" })
    );
    expect(fifthRes.status).toBe(429);
    expect(fifthRes.headers.get("Retry-After")).toBeTruthy();
    expect(await fifthRes.json()).toEqual({
      success: false,
      error:
        "Troppi tentativi di accesso non riusciti. Riprova tra qualche minuto.",
    });
  });

  it("restituisce 403 se l'account è disattivato o bloccato", async () => {
    mocks.findFirst.mockResolvedValueOnce({
      id: "u-disabled",
      name: "Ex Cameriere",
      email: "ex@pizzeria.it",
      passwordHash: "hashed-pw",
      role: "cameriere",
      phone: null,
      points: 0,
      lastOrderAt: null,
      createdAt: "2026-12-03T16:00:00.000Z",
      isActive: false,
    });

    const res = await POST(
      makeReq({ email: "ex@pizzeria.it", password: "Password123!" })
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      success: false,
      error:
        "Questo account è stato disattivato. Contatta il gestore del locale.",
    });
  });

  it("effettua il login con successo, imposta il cookie sicuro e non espone passwordHash", async () => {
    vi.stubEnv("NODE_ENV", "production");

    mocks.findFirst.mockResolvedValueOnce({
      id: "u-gestore-1",
      name: "Luca Verdi",
      email: "luca@pizzeria.it",
      passwordHash: "super-secret-hash",
      role: "gestore",
      phone: "+393339998877",
      points: 15,
      lastOrderAt: null,
      createdAt: "2026-12-03T16:00:00.000Z",
    });
    mocks.verifyPassword.mockReturnValueOnce(true);

    const res = await POST(
      makeReq({ email: "  LUCA@PIZZERIA.IT ", password: "Password123!" })
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({
      success: true,
      user: {
        id: "u-gestore-1",
        name: "Luca Verdi",
        email: "luca@pizzeria.it",
        role: "gestore",
        phone: "+393339998877",
        points: 15,
        lastOrderAt: null,
        createdAt: "2026-12-03T16:00:00.000Z",
      },
    });
    expect(body.user.passwordHash).toBeUndefined();

    const cookie = res.cookies.get("pizzeria_session");
    expect(cookie?.value).toBe("signed-session-token");
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("lax");
    expect(cookie?.secure).toBe(true);
  });

  it("nasconde dettagli interni su errore 500 del database", async () => {
    mocks.findFirst.mockRejectedValueOnce(new Error("DB connection refused"));

    const res = await POST(
      makeReq({ email: "mario@pizzeria.it", password: "Password123!" })
    );
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      success: false,
      error: "Errore durante il login",
    });
  });
});