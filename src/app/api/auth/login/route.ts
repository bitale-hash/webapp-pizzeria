// src/app/api/auth/login/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionUserId,
  verifyPassword,
} from "../../../../lib/auth";
import {
  getPhoneLookupCandidates,
  normalizeEmail,
  normalizePhone,
  validateEmail,
  validatePhone,
} from "../../../../lib/validation";

const loginSchema = z.object({
  email: z.string().trim().min(1, "Inserisci email o telefono e password.").max(150),
  password: z.string().min(1, "Inserisci email o telefono e password.").max(200),
});

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_WINDOW_MS = 15 * 60 * 1000; // 15 minuti

type AttemptEntry = {
  count: number;
  firstFailedAt: number;
  lockedUntil?: number;
};

const globalForRateLimit = globalThis as typeof globalThis & {
  __loginAttemptsMap?: Map<string, AttemptEntry>;
};

const loginAttemptsMap =
  globalForRateLimit.__loginAttemptsMap ?? new Map<string, AttemptEntry>();
globalForRateLimit.__loginAttemptsMap = loginAttemptsMap;

export function resetLoginRateLimitStore() {
  loginAttemptsMap.clear();
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "unknown-ip";
}

function getRateLimitKey(ip: string, identifier: string): string {
  return `${ip}:${identifier}`;
}

function checkRateLimit(key: string, now = Date.now()): {
  blocked: boolean;
  retryAfterSeconds: number;
} {
  const entry = loginAttemptsMap.get(key);
  if (!entry) {
    return { blocked: false, retryAfterSeconds: 0 };
  }

  if (entry.lockedUntil && entry.lockedUntil > now) {
    return {
      blocked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)),
    };
  }

  if (now - entry.firstFailedAt > LOCK_WINDOW_MS) {
    loginAttemptsMap.delete(key);
    return { blocked: false, retryAfterSeconds: 0 };
  }

  return { blocked: false, retryAfterSeconds: 0 };
}

function recordFailedAttempt(key: string, now = Date.now()): {
  blocked: boolean;
  retryAfterSeconds: number;
} {
  const existing = loginAttemptsMap.get(key);
  if (!existing || now - existing.firstFailedAt > LOCK_WINDOW_MS) {
    loginAttemptsMap.set(key, {
      count: 1,
      firstFailedAt: now,
    });
    return { blocked: false, retryAfterSeconds: 0 };
  }

  const nextCount = existing.count + 1;
  if (nextCount >= MAX_FAILED_ATTEMPTS) {
    const lockedUntil = now + LOCK_WINDOW_MS;
    loginAttemptsMap.set(key, {
      count: nextCount,
      firstFailedAt: existing.firstFailedAt,
      lockedUntil,
    });
    return {
      blocked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((lockedUntil - now) / 1000)),
    };
  }

  loginAttemptsMap.set(key, {
    count: nextCount,
    firstFailedAt: existing.firstFailedAt,
  });
  return { blocked: false, retryAfterSeconds: 0 };
}

function clearAttempts(key: string) {
  loginAttemptsMap.delete(key);
}

function isAccountDisabled(user: Record<string, unknown>): boolean {
  if ("isActive" in user && user.isActive === false) {
    return true;
  }
  if ("blockedAt" in user && user.blockedAt) {
    return true;
  }
  return false;
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.json().catch(() => null);
    if (!isPlainRecord(rawBody)) {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido." },
        { status: 400 }
      );
    }

    const parsed = loginSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Inserisci email o telefono e password.",
        },
        { status: 400 }
      );
    }

    const rawIdentifier = parsed.data.email.trim();
    const password = parsed.data.password;

    const looksLikeEmail = rawIdentifier.includes("@");
    const email = looksLikeEmail ? normalizeEmail(rawIdentifier) : "";
    const normalizedPhone = !looksLikeEmail ? normalizePhone(rawIdentifier) : "";

    if (looksLikeEmail) {
      const emailCheck = validateEmail(email);
      if (!emailCheck.valid) {
        return NextResponse.json(
          { success: false, error: emailCheck.error },
          { status: 400 }
        );
      }
    } else {
      const phoneCheck = validatePhone(normalizedPhone, true);
      if (!phoneCheck.valid) {
        return NextResponse.json(
          {
            success: false,
            error: "Inserisci un'email o un numero di telefono valido.",
          },
          { status: 400 }
        );
      }
    }

    const rateIdentifier = looksLikeEmail ? email : normalizedPhone;
    const ip = getClientIp(request);
    const rateKey = getRateLimitKey(ip, rateIdentifier);
    const rateStatus = checkRateLimit(rateKey);

    if (rateStatus.blocked) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Troppi tentativi di accesso non riusciti. Riprova tra qualche minuto.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateStatus.retryAfterSeconds),
          },
        }
      );
    }

    const userSelect = {
      id: true,
      name: true,
      email: true,
      passwordHash: true,
      role: true,
      phone: true,
      points: true,
      lastOrderAt: true,
      createdAt: true,
    } as const;

    const user = looksLikeEmail
      ? await prisma.user.findFirst({
          where: { email: { equals: email, mode: "insensitive" } },
          select: userSelect,
        })
      : await prisma.user.findFirst({
          where: { phone: { in: getPhoneLookupCandidates(rawIdentifier) } },
          select: userSelect,
        });

    if (!user || typeof user.passwordHash !== "string" || !user.passwordHash) {
      const failedResult = recordFailedAttempt(rateKey);
      if (failedResult.blocked) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Troppi tentativi di accesso non riusciti. Riprova tra qualche minuto.",
          },
          {
            status: 429,
            headers: {
              "Retry-After": String(failedResult.retryAfterSeconds),
            },
          }
        );
      }
      return NextResponse.json(
        { success: false, error: "Credenziali non corrette." },
        { status: 401 }
      );
    }

    if (isAccountDisabled(user as Record<string, unknown>)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Questo account è stato disattivato. Contatta il gestore del locale.",
        },
        { status: 403 }
      );
    }

    let isPasswordValid = false;
    try {
      isPasswordValid = verifyPassword(password, user.passwordHash);
    } catch {
      isPasswordValid = false;
    }

    if (!isPasswordValid) {
      const failedResult = recordFailedAttempt(rateKey);
      if (failedResult.blocked) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Troppi tentativi di accesso non riusciti. Riprova tra qualche minuto.",
          },
          {
            status: 429,
            headers: {
              "Retry-After": String(failedResult.retryAfterSeconds),
            },
          }
        );
      }
      return NextResponse.json(
        { success: false, error: "Credenziali non corrette." },
        { status: 401 }
      );
    }

    clearAttempts(rateKey);

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      points: user.points,
      lastOrderAt: user.lastOrderAt,
      createdAt: user.createdAt,
    };

    const isProduction = process.env.NODE_ENV === "production";
    const maxAge = isProduction
      ? 60 * 60 * 24 * 7 // 7 giorni in produzione
      : 60 * 60 * 24 * 30; // 30 giorni in sviluppo

    const response = NextResponse.json({ success: true, user: safeUser });

    response.cookies.set(SESSION_COOKIE_NAME, signSessionUserId(user.id), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: isProduction,
      maxAge,
    });

    return response;
  } catch (error: unknown) {
    console.error("Errore durante il login:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Errore durante il login",
      },
      { status: 500 }
    );
  }
}