//tests/api/auth-phone-verify-otp.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const mocks = vi.hoisted(() => {
  return {
    findFirst: vi.fn(),
    create: vi.fn(),
    hashPassword: vi.fn(),
    signSessionUserId: vi.fn(),
    normalizePhone: vi.fn(),
    validateName: vi.fn(),
    validatePhone: vi.fn(),
    verifyOtpChallenge: vi.fn(),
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
  normalizePhone: mocks.normalizePhone,
  validateName: mocks.validateName,
  validatePhone: mocks.validatePhone,
}));

vi.mock("../../src/lib/otp", () => ({
  verifyOtpChallenge: mocks.verifyOtpChallenge,
}));

import {
  POST,
  resetVerifyOtpStores,
} from "../../src/app/api/auth/phone/verify-otp/route";

function makeReq(body?: unknown, ip = "10.0.1.10") {
  return new Request("http://localhost:3000/api/auth/phone/verify-otp", {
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

describe("API /api/auth/phone/verify-otp", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetVerifyOtpStores();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("SESSION_COOKIE_DOMAIN", "");
    mocks.normalizePhone.mockImplementation((v: string) =>
      v.trim().replace(/[\s()-]/g, "")
    );
    mocks.validatePhone.mockReturnValue({ valid: true });
    mocks.validateName.mockReturnValue({ valid: true });
    mocks.verifyOtpChallenge.mockReturnValue({ ok: true });
    mocks.hashPassword.mockReturnValue("hashed-otp-secret");
    mocks.signSessionUserId.mockReturnValue("signed-otp-session");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("rifiuta JSON non valido, array, codice OTP non a 6 cifre e telefono non valido (400)", async () => {
    expect((await POST(makeReq("{bad"))).status).toBe(400);
    expect((await POST(makeReq(["+393331234567"]))).status).toBe(400);
    expect(
      (
        await POST(
          makeReq({
            phone: "+393331234567",
            code: "123",
            challengeToken: "tok-1",
          })
        )
      ).status
    ).toBe(400);

    mocks.validatePhone.mockReturnValueOnce({
      valid: false,
      error: "Telefono non valido.",
    });
    const badPhoneRes = await POST(
      makeReq({
        phone: "000",
        code: "123456",
        challengeToken: "tok-1",
      })
    );
    expect(badPhoneRes.status).toBe(400);
    expect(await badPhoneRes.json()).toEqual({
      success: false,
      error: "Telefono non valido.",
    });
  });

  it("gestisce OTP errato, blocco 429 dopo troppi tentativi e impedisce il riutilizzo dello stesso challengeToken", async () => {
    mocks.verifyOtpChallenge.mockReturnValueOnce({
      ok: false,
      error: "Codice OTP non valido.",
    });

    const invalidRes = await POST(
      makeReq({
        phone: "+393331234567",
        code: "999999",
        challengeToken: "tok-invalid",
      })
    );
    expect(invalidRes.status).toBe(400);
    expect(await invalidRes.json()).toEqual({
      success: false,
      error: "Codice OTP non valido.",
    });

    // 5 tentativi falliti -> 429
    mocks.verifyOtpChallenge.mockReturnValue({
      ok: false,
      error: "Codice OTP non valido.",
    });
    for (let i = 0; i < 4; i++) {
      await POST(
        makeReq(
          {
            phone: "+393339998877",
            code: "111111",
            challengeToken: `tok-fail-${i}`,
          },
          "10.0.1.99"
        )
      );
    }
    const rateLimitedRes = await POST(
      makeReq(
        {
          phone: "+393339998877",
          code: "111111",
          challengeToken: "tok-fail-4",
        },
        "10.0.1.99"
      )
    );
    expect(rateLimitedRes.status).toBe(429);
    expect(rateLimitedRes.headers.get("Retry-After")).toBeTruthy();

    // Verifica riuscita e poi tentativo di riutilizzo dello stesso challengeToken
    mocks.verifyOtpChallenge.mockReturnValueOnce({ ok: true });
    mocks.findFirst.mockResolvedValueOnce({
      id: "u-1",
      name: "Mario",
      email: "phone_393331234567@pizzeria.local",
      role: "cliente",
      phone: "+393331234567",
      points: 5,
      lastOrderAt: null,
      createdAt: "2026-12-03T16:00:00.000Z",
    });

    const firstOk = await POST(
      makeReq(
        {
          phone: "+393331234567",
          code: "123456",
          challengeToken: "tok-once",
        },
        "10.0.1.50"
      )
    );
    expect(firstOk.status).toBe(200);

    const replayRes = await POST(
      makeReq(
        {
          phone: "+393331234567",
          code: "123456",
          challengeToken: "tok-once",
        },
        "10.0.1.50"
      )
    );
    expect(replayRes.status).toBe(400);
    expect(await replayRes.json()).toEqual({
      success: false,
      error: "Questo codice di verifica è già stato utilizzato.",
    });
  });

  it("chiede needsName se il numero è nuovo ma il nome manca o non è valido, poi crea il cliente", async () => {
    mocks.findFirst.mockResolvedValueOnce(null);
    mocks.validateName.mockReturnValueOnce({
      valid: false,
      error: "Nome obbligatorio",
    });

    const needsNameRes = await POST(
      makeReq({
        phone: "+39 333 777 8899",
        code: "654321",
        challengeToken: "tok-new-user",
      })
    );
    expect(needsNameRes.status).toBe(400);
    expect(await needsNameRes.json()).toEqual({
      success: false,
      needsName: true,
      error:
        "Numero verificato: inserisci il tuo nome per completare il profilo.",
    });

    mocks.findFirst.mockResolvedValueOnce(null);
    mocks.validateName.mockReturnValueOnce({ valid: true });
    const createdUser = {
      id: "u-new-phone",
      name: "Elena Conti",
      email: "phone_393337778899@pizzeria.local",
      role: "cliente",
      phone: "+393337778899",
      points: 0,
      lastOrderAt: null,
      createdAt: "2026-12-03T16:00:00.000Z",
    };
    mocks.create.mockResolvedValueOnce(createdUser);

    const createdRes = await POST(
      makeReq({
        phone: "+39 333 777 8899",
        code: "654321",
        challengeToken: "tok-new-user-2",
        name: "Elena Conti",
      })
    );
    expect(createdRes.status).toBe(200);
    expect(await createdRes.json()).toEqual({ success: true, user: createdUser });
    expect(createdRes.cookies.get("pizzeria_session")?.value).toBe(
      "signed-otp-session"
    );
  });

  it("gestisce P2002 con 409 e nasconde dettagli interni su errore 500", async () => {
    mocks.findFirst.mockResolvedValueOnce(null);
    mocks.create.mockRejectedValueOnce({
      code: "P2002",
      meta: { target: ["phone"] },
    });

    const p2002PhoneRes = await POST(
      makeReq({
        phone: "+393331234567",
        code: "123456",
        challengeToken: "tok-p2002-phone",
        name: "Test",
      })
    );
    expect(p2002PhoneRes.status).toBe(409);
    expect(await p2002PhoneRes.json()).toEqual({
      success: false,
      error: "Questo numero di telefono è già associato a un altro account.",
      field: "phone",
    });

    mocks.findFirst.mockRejectedValueOnce(new Error("DB down"));
    const errRes = await POST(
      makeReq({
        phone: "+393331234567",
        code: "123456",
        challengeToken: "tok-500",
      })
    );
    expect(errRes.status).toBe(500);
    expect(errRes.headers.get("Cache-Control")).toBe("no-store");
    expect(await errRes.json()).toEqual({
      success: false,
      error: "Errore verifica telefono",
    });
  });
});