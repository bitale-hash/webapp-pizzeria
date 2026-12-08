//tests/api/auth-phone-send-otp.route.test.ts

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mocks = vi.hoisted(() => {
  return {
    findFirst: vi.fn(),
    normalizePhone: vi.fn(),
    validatePhone: vi.fn(),
    generateOtpCode: vi.fn(),
    signOtpChallenge: vi.fn(),
  };
});

vi.mock("../../src/lib/prisma", () => ({
  prisma: {
    user: {
      findFirst: mocks.findFirst,
    },
  },
}));

vi.mock("../../src/lib/validation", () => ({
  normalizePhone: mocks.normalizePhone,
  validatePhone: mocks.validatePhone,
}));

vi.mock("../../src/lib/otp", () => ({
  generateOtpCode: mocks.generateOtpCode,
  signOtpChallenge: mocks.signOtpChallenge,
}));

import {
  POST,
  resetPhoneOtpRateLimitStore,
} from "../../src/app/api/auth/phone/send-otp/route";

function makeReq(body?: unknown, ip = "10.0.0.1") {
  return new Request("http://localhost:3000/api/auth/phone/send-otp", {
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

describe("API /api/auth/phone/send-otp", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetPhoneOtpRateLimitStore();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("NODE_ENV", "test");
    mocks.normalizePhone.mockImplementation((v: string) =>
      v.trim().replace(/[\s()-]/g, "")
    );
    mocks.validatePhone.mockReturnValue({ valid: true });
    mocks.generateOtpCode.mockReturnValue("482910");
    mocks.signOtpChallenge.mockReturnValue("signed-otp-challenge-token");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("rifiuta JSON non valido, array, non-oggetto, campi mancanti e telefono non valido (400)", async () => {
    expect((await POST(makeReq("{bad"))).status).toBe(400);
    expect((await POST(makeReq(["+393331234567"]))).status).toBe(400);
    expect((await POST(makeReq({ phone: "" }))).status).toBe(400);

    mocks.validatePhone.mockReturnValueOnce({
      valid: false,
      error: "Numero di telefono non valido.",
    });
    const badPhoneRes = await POST(makeReq({ phone: "123" }));
    expect(badPhoneRes.status).toBe(400);
    expect(await badPhoneRes.json()).toEqual({
      success: false,
      error: "Numero di telefono non valido.",
    });
  });

  it("blocca con 429 e Retry-After dopo troppi tentativi", async () => {
    mocks.findFirst.mockResolvedValue(null);

    for (let i = 0; i < 5; i++) {
      const res = await POST(makeReq({ phone: "+39 333 111 2233" }, "10.0.0.9"));
      expect(res.status).toBe(200);
    }

    const blockedRes = await POST(
      makeReq({ phone: "+39 333 111 2233" }, "10.0.0.9")
    );
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers.get("Retry-After")).toBeTruthy();
    expect(await blockedRes.json()).toEqual({
      success: false,
      error: "Troppi tentativi di invio codice. Riprova tra qualche minuto.",
    });
  });

  it("restituisce 503 in produzione quando il provider SMS non è ancora configurato", async () => {
    vi.stubEnv("NODE_ENV", "production");

    const res = await POST(makeReq({ phone: "+393331234567" }));
    expect(res.status).toBe(503);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      success: false,
      error: "Accesso tramite codice SMS non ancora attivo in produzione.",
    });
  });

  it("restituisce 403 se l'utente associato al telefono è disattivato o bloccato", async () => {
    mocks.findFirst.mockResolvedValueOnce({
      id: "u-blocked",
      name: "Cliente Bloccato",
      isActive: false,
    });

    const res = await POST(makeReq({ phone: "+393331234567" }));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      success: false,
      error:
        "Questo account è stato disattivato. Contatta il gestore del locale.",
    });
  });

  it("genera challengeToken e devCode in sviluppo/test indicando isNewUser correttamente", async () => {
    mocks.findFirst.mockResolvedValueOnce(null);

    const newUserRes = await POST(makeReq({ phone: "+39 333 123 4567" }));
    expect(newUserRes.status).toBe(200);
    expect(await newUserRes.json()).toEqual({
      success: true,
      phone: "+393331234567",
      isNewUser: true,
      challengeToken: "signed-otp-challenge-token",
      devCode: "482910",
    });

    mocks.findFirst.mockResolvedValueOnce({ id: "u-1", name: "Mario" });

    const existingUserRes = await POST(makeReq({ phone: "+393331234567" }));
    expect(existingUserRes.status).toBe(200);
    expect(await existingUserRes.json()).toEqual({
      success: true,
      phone: "+393331234567",
      isNewUser: false,
      challengeToken: "signed-otp-challenge-token",
      devCode: "482910",
    });
  });

  it("gestisce errori 500 in modo sicuro", async () => {
    mocks.findFirst.mockRejectedValueOnce(new Error("DB error"));

    const res = await POST(makeReq({ phone: "+393331234567" }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      success: false,
      error: "Errore invio codice SMS",
    });
  });
});