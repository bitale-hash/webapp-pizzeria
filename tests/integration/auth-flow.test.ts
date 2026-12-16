//tests/integration/auth-flow.test.ts
import crypto from "crypto";
import { NextRequest } from "next/server";
import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { prisma } from "../../src/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionUserId,
  hashPassword,
} from "../../src/lib/auth";
import {
  POST as registerUser,
  resetRegisterRateLimitStore,
} from "../../src/app/api/auth/register/route";
import {
  POST as loginUser,
  resetLoginRateLimitStore,
} from "../../src/app/api/auth/login/route";
import {
  GET as getMe,
} from "../../src/app/api/auth/me/route";
import {
  POST as logoutUser,
  resetRevokedSessionsStore,
} from "../../src/app/api/auth/logout/route";
import { POST as checkEmail } from "../../src/app/api/auth/check-email/route";
import { POST as googleAuth } from "../../src/app/api/auth/google/route";
import { POST as changePassword } from "../../src/app/api/auth/change-password/route";
import { POST as forgotPassword } from "../../src/app/api/auth/forgot-password/route";
import { POST as resetPassword } from "../../src/app/api/auth/reset-password/route";
import {
  POST as sendPhoneOtp,
  resetPhoneOtpRateLimitStore,
} from "../../src/app/api/auth/phone/send-otp/route";
import {
  POST as verifyPhoneOtp,
  resetVerifyOtpStores,
} from "../../src/app/api/auth/phone/verify-otp/route";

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

vi.mock("../../src/lib/mailer", () => ({
  sendPasswordResetEmail: vi.fn(async () => undefined),
}));

const TEST_USER_PREFIX = "int-auth-user-";

async function setSessionCookie(userId: string | null) {
  if (!userId) {
    cookieJar.delete(SESSION_COOKIE_NAME);
    return;
  }
  cookieJar.set(SESSION_COOKIE_NAME, signSessionUserId(userId));
}

function makeJsonRequest(
  url: string,
  method: "POST",
  body?: unknown,
  cookieValue?: string
) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (cookieValue) {
    headers.Cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(cookieValue)}`;
  }
  return new Request(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("Integration Flow: Registrazione, Login, Sessione, OTP e Password", () => {
  const createdUserIds: string[] = [];
  const createdEmails: string[] = [];
  const createdPhones: string[] = [];

  beforeEach(async () => {
    vi.clearAllMocks();
    resetRegisterRateLimitStore();
    resetLoginRateLimitStore();
    resetRevokedSessionsStore();
    resetPhoneOtpRateLimitStore();
    resetVerifyOtpStores();
    await setSessionCookie(null);
  });

  afterAll(async () => {
    await setSessionCookie(null);

    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }

    if (createdEmails.length > 0 || createdPhones.length > 0) {
      await prisma.user.deleteMany({
        where: {
          OR: [
            ...(createdEmails.length > 0 ? [{ email: { in: createdEmails } }] : []),
            ...(createdPhones.length > 0 ? [{ phone: { in: createdPhones } }] : []),
          ],
        },
      });
    }

    await prisma.$disconnect();
  });

  it("1. Registrazione, check-email, login (email/telefono), /api/auth/me e logout", async () => {
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
    const email = `${TEST_USER_PREFIX}${stamp}@test.local`;
    const phone = `+3934${stamp.slice(-8)}`;
    createdEmails.push(email);
    createdPhones.push(phone);

    // Check email prima della registrazione -> exists: false
    const checkBefore = await checkEmail(
      makeJsonRequest("http://localhost:3000/api/auth/check-email", "POST", {
        email,
      })
    );
    expect(checkBefore.status).toBe(200);
    expect((await checkBefore.json()).exists).toBe(false);

    // Registrazione valida -> 201
    const regRes = await registerUser(
      makeJsonRequest("http://localhost:3000/api/auth/register", "POST", {
        name: "Mario Rossi",
        email,
        password: "AuthPassword123!",
        phone,
      })
    );
    expect(regRes.status).toBe(201);
    const regJson = await regRes.json();
    expect(regJson.success).toBe(true);
    expect(regJson.user.email).toBe(email);
    createdUserIds.push(String(regJson.user.id));

    // Duplicato email -> 409
    const dupEmailRes = await registerUser(
      makeJsonRequest("http://localhost:3000/api/auth/register", "POST", {
        name: "Mario Duplicato",
        email,
        password: "AuthPassword123!",
        phone: `+3935${stamp.slice(-8)}`,
      })
    );
    expect(dupEmailRes.status).toBe(409);

    // Duplicato telefono -> 409
    const dupPhoneRes = await registerUser(
      makeJsonRequest("http://localhost:3000/api/auth/register", "POST", {
        name: "Mario Tel Duplicato",
        email: `altro-${stamp}@test.local`,
        password: "AuthPassword123!",
        phone,
      })
    );
    expect(dupPhoneRes.status).toBe(409);

    // Check email dopo registrazione -> exists: true
    const checkAfter = await checkEmail(
      makeJsonRequest("http://localhost:3000/api/auth/check-email", "POST", {
        email,
      })
    );
    expect(checkAfter.status).toBe(200);
    expect((await checkAfter.json()).exists).toBe(true);

    // Password errata al login -> 401
    const badLoginRes = await loginUser(
      makeJsonRequest("http://localhost:3000/api/auth/login", "POST", {
        email,
        password: "WrongPassword999!",
      })
    );
    expect(badLoginRes.status).toBe(401);

    // Login valido tramite telefono
    const phoneLoginRes = await loginUser(
      makeJsonRequest("http://localhost:3000/api/auth/login", "POST", {
        email: phone,
        password: "AuthPassword123!",
      })
    );
    expect(phoneLoginRes.status).toBe(200);
    const phoneLoginJson = await phoneLoginRes.json();
    expect(phoneLoginJson.success).toBe(true);
    expect(phoneLoginJson.user.id).toBe(regJson.user.id);

    // Imposta cookie di sessione e verifica /api/auth/me e /api/auth/logout
    const signedToken = signSessionUserId(String(regJson.user.id));
    await setSessionCookie(String(regJson.user.id));

    const meRes = await getMe(
      new Request("http://localhost:3000/api/auth/me", {
        headers: {
          Cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(signedToken)}`,
        },
      })
    );
    expect(meRes.status).toBe(200);
    const meJson = await meRes.json();
    expect(meJson.user?.id).toBe(regJson.user.id);

    const logoutRes = await logoutUser(
      makeJsonRequest(
        "http://localhost:3000/api/auth/logout",
        "POST",
        undefined,
        signedToken
      )
    );
    expect(logoutRes.status).toBe(200);

    // Dopo revoca del token, /api/auth/me deve restituire user: null
    const meAfterLogout = await getMe(
      new Request("http://localhost:3000/api/auth/me", {
        headers: {
          Cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(signedToken)}`,
        },
      })
    );
    expect(meAfterLogout.status).toBe(200);
    expect((await meAfterLogout.json()).user).toBeNull();
  });

  it("2. Change-password, forgot-password e reset-password", async () => {
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
    const email = `${TEST_USER_PREFIX}pwd-${stamp}@test.local`;
    createdEmails.push(email);

    const user = await prisma.user.create({
      data: {
        id: `${TEST_USER_PREFIX}pwd-${stamp}`,
        name: "Utente Password",
        email,
        passwordHash: hashPassword("OldPass123!"),
        role: "cliente",
        points: 0,
      },
    });
    createdUserIds.push(user.id);

    await setSessionCookie(user.id);

    // Cambio password con password attuale errata -> 400
    const badChangeRes = await changePassword(
      new NextRequest("http://localhost:3000/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: "WrongOldPassword!",
          newPassword: "NewPass123!",
          confirmPassword: "NewPass123!",
        }),
      })
    );
    expect(badChangeRes.status).toBe(400);

    // Cambio password valido -> 200 e login con nuova password
    const okChangeRes = await changePassword(
      new NextRequest("http://localhost:3000/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: "OldPass123!",
          newPassword: "NewPass123!",
          confirmPassword: "NewPass123!",
        }),
      })
    );
    expect(okChangeRes.status).toBe(200);

    const loginAfterChange = await loginUser(
      makeJsonRequest("http://localhost:3000/api/auth/login", "POST", {
        email,
        password: "NewPass123!",
      })
    );
    expect(loginAfterChange.status).toBe(200);

    // Forgot-password genera hash e scadenza sul DB
    const forgotRes = await forgotPassword(
      makeJsonRequest("http://localhost:3000/api/auth/forgot-password", "POST", {
        email,
      })
    );
    expect(forgotRes.status).toBe(200);

    // Reset-password con token diretto impostato sul DB (hash sha256)
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetPasswordTokenHash: tokenHash,
        resetPasswordExpiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });

    const resetRes = await resetPassword(
      makeJsonRequest("http://localhost:3000/api/auth/reset-password", "POST", {
        token: rawToken,
        newPassword: "ResetPass123!",
        confirmPassword: "ResetPass123!",
      })
    );
    expect(resetRes.status).toBe(200);

    // Riutilizzo dello stesso token già consumato -> 400
    const replayResetRes = await resetPassword(
      makeJsonRequest("http://localhost:3000/api/auth/reset-password", "POST", {
        token: rawToken,
        newPassword: "AnotherPass123!",
        confirmPassword: "AnotherPass123!",
      })
    );
    expect(replayResetRes.status).toBe(400);

    // Login con password reimpostata
    const loginAfterReset = await loginUser(
      makeJsonRequest("http://localhost:3000/api/auth/login", "POST", {
        email,
        password: "ResetPass123!",
      })
    );
    expect(loginAfterReset.status).toBe(200);
  });

  it("3. Verifica telefono OTP (send-otp e verify-otp) e accesso Google devQuickLogin", async () => {
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
    const phone = `+3936${stamp.slice(-8)}`;
    createdPhones.push(phone);

    // Invio OTP
    const sendRes = await sendPhoneOtp(
      makeJsonRequest("http://localhost:3000/api/auth/phone/send-otp", "POST", {
        phone,
      })
    );
    expect(sendRes.status).toBe(200);
    const sendJson = await sendRes.json();
    expect(sendJson.success).toBe(true);
    expect(sendJson.challengeToken).toBeTruthy();
    expect(sendJson.devCode).toBeTruthy();

    const normalizedPhone = String(sendJson.phone || phone);
    if (!createdPhones.includes(normalizedPhone)) {
      createdPhones.push(normalizedPhone);
    }

    // Verifica OTP con codice errato -> 400
    const badOtpRes = await verifyPhoneOtp(
      makeJsonRequest(
        "http://localhost:3000/api/auth/phone/verify-otp",
        "POST",
        {
          phone: normalizedPhone,
          code: "000000",
          challengeToken: sendJson.challengeToken,
          name: "Cliente OTP",
        }
      )
    );
    expect(badOtpRes.status).toBe(400);

    // Verifica OTP valida usando challengeToken e devCode restituiti da send-otp
    const okOtpRes = await verifyPhoneOtp(
      makeJsonRequest(
        "http://localhost:3000/api/auth/phone/verify-otp",
        "POST",
        {
          phone: normalizedPhone,
          code: String(sendJson.devCode),
          challengeToken: String(sendJson.challengeToken),
          name: "Cliente OTP",
        }
      )
    );
    expect(okOtpRes.status).toBe(200);
    const okOtpJson = await okOtpRes.json();
    expect(okOtpJson.success).toBe(true);
    expect(okOtpJson.user.phone).toBe(normalizedPhone);
    createdUserIds.push(String(okOtpJson.user.id));

    // Google devQuickLogin (in ambiente non production)
    const googleEmail = "cliente.google@test.it";
    createdEmails.push(googleEmail);
    const googleRes = await googleAuth(
      makeJsonRequest("http://localhost:3000/api/auth/google", "POST", {
        devQuickLogin: true,
      })
    );
    expect(googleRes.status).toBe(200);
    const googleJson = await googleRes.json();
    expect(googleJson.success).toBe(true);
    expect(googleJson.user.email).toBe(googleEmail);
    createdUserIds.push(String(googleJson.user.id));
  });
});