// src/app/api/auth/phone/verify-otp/route.ts
import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "../../../../../lib/prisma";
import {
  SESSION_COOKIE_NAME,
  hashPassword,
  signSessionUserId,
} from "../../../../../lib/auth";
import {
  normalizePhone,
  validateName,
  validatePhone,
} from "../../../../../lib/validation";
import { verifyOtpChallenge } from "../../../../../lib/otp";

const verifyOtpSchema = z.object({
  phone: z.string().trim().min(1, "Inserisci un numero di telefono.").max(40),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Inserisci il codice OTP a 6 cifre."),
  challengeToken: z.string().min(1, "Sessione di verifica mancante.").max(2000),
  name: z.string().trim().max(120).optional().default(""),
});

type VerifyRateEntry = {
  count: number;
  resetAt: number;
};

const globalForVerifyOtp = globalThis as typeof globalThis & {
  __verifyOtpRateMap?: Map<string, VerifyRateEntry>;
  __usedOtpChallenges?: Map<string, number>;
};

const verifyOtpRateMap =
  globalForVerifyOtp.__verifyOtpRateMap ?? new Map<string, VerifyRateEntry>();
globalForVerifyOtp.__verifyOtpRateMap = verifyOtpRateMap;

const usedOtpChallenges =
  globalForVerifyOtp.__usedOtpChallenges ?? new Map<string, number>();
globalForVerifyOtp.__usedOtpChallenges = usedOtpChallenges;

const VERIFY_WINDOW_MS = 10 * 60 * 1000; // 10 minuti
const VERIFY_MAX_FAILED = 5;
const CHALLENGE_TTL_MS = 15 * 60 * 1000;

export function resetVerifyOtpStores(): void {
  verifyOtpRateMap.clear();
  usedOtpChallenges.clear();
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function getErrorCode(err: unknown): string | undefined {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

function getErrorTarget(err: unknown): string {
  if (typeof err === "object" && err !== null && "meta" in err) {
    const meta = (err as { meta?: { target?: unknown } }).meta;
    return String(meta?.target ?? "").toLowerCase();
  }
  return "";
}

function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

function checkVerifyRateLimit(key: string, now = Date.now()): {
  blocked: boolean;
  retryAfterSeconds: number;
} {
  const entry = verifyOtpRateMap.get(key);
  if (!entry) return { blocked: false, retryAfterSeconds: 0 };

  if (now > entry.resetAt) {
    verifyOtpRateMap.delete(key);
    return { blocked: false, retryAfterSeconds: 0 };
  }

  if (entry.count >= VERIFY_MAX_FAILED) {
    return {
      blocked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  return { blocked: false, retryAfterSeconds: 0 };
}

function recordFailedVerify(key: string, now = Date.now()): {
  blocked: boolean;
  retryAfterSeconds: number;
} {
  const existing = verifyOtpRateMap.get(key);
  if (!existing || now > existing.resetAt) {
    const resetAt = now + VERIFY_WINDOW_MS;
    verifyOtpRateMap.set(key, { count: 1, resetAt });
    return { blocked: false, retryAfterSeconds: 0 };
  }

  const nextCount = existing.count + 1;
  verifyOtpRateMap.set(key, { count: nextCount, resetAt: existing.resetAt });

  if (nextCount >= VERIFY_MAX_FAILED) {
    return {
      blocked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  return { blocked: false, retryAfterSeconds: 0 };
}

function cleanupExpiredChallenges(now = Date.now()): void {
  for (const [token, expiresAt] of usedOtpChallenges.entries()) {
    if (expiresAt <= now) {
      usedOtpChallenges.delete(token);
    }
  }
}

export async function POST(request: Request) {
  const noStoreHeaders = { "Cache-Control": "no-store" };

  try {
    const rawBody = await request.json().catch(() => null);
    if (!isPlainRecord(rawBody)) {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido." },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const parsed = verifyOtpSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsed.error.issues[0]?.message ||
            "Dati di verifica non validi.",
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const rawNormalizedPhone = normalizePhone(parsed.data.phone);
    const phone = (rawNormalizedPhone ?? parsed.data.phone).trim();
    const code = parsed.data.code;
    const challengeToken = parsed.data.challengeToken;
    const rawName = parsed.data.name.trim();

    const phoneCheck = validatePhone(phone, true);
    if (!phoneCheck.valid) {
      return NextResponse.json(
        { success: false, error: phoneCheck.error },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const ip = getClientIp(request);
    const rateKey = `${ip}:${phone}`;
    const currentLimit = checkVerifyRateLimit(rateKey);
    if (currentLimit.blocked) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Troppi tentativi di verifica non riusciti. Riprova tra qualche minuto.",
        },
        {
          status: 429,
          headers: {
            ...noStoreHeaders,
            "Retry-After": String(currentLimit.retryAfterSeconds),
          },
        }
      );
    }

    cleanupExpiredChallenges();
    if (usedOtpChallenges.has(challengeToken)) {
      return NextResponse.json(
        {
          success: false,
          error: "Questo codice di verifica è già stato utilizzato.",
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const verified = verifyOtpChallenge(challengeToken, phone, code);
    if (!verified.ok) {
      const failed = recordFailedVerify(rateKey);
      if (failed.blocked) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Troppi tentativi di verifica non riusciti. Riprova tra qualche minuto.",
          },
          {
            status: 429,
            headers: {
              ...noStoreHeaders,
              "Retry-After": String(failed.retryAfterSeconds),
            },
          }
        );
      }

      return NextResponse.json(
        { success: false, error: verified.error },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const userSelect = {
      id: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      points: true,
      lastOrderAt: true,
      createdAt: true,
    } as const;

    let user = await prisma.user.findFirst({
      where: { phone },
      select: userSelect,
    });

    if (!user) {
      const nameCheck = validateName(rawName);
      if (!nameCheck.valid) {
        return NextResponse.json(
          {
            success: false,
            needsName: true,
            error:
              "Numero verificato: inserisci il tuo nome per completare il profilo.",
          },
          { status: 400, headers: noStoreHeaders }
        );
      }

      const digitsOnly = phone.replace(/\D/g, "");
      const syntheticEmail = (
        digitsOnly
          ? `phone_${digitsOnly}@pizzeria.local`
          : `phone_${crypto.randomBytes(6).toString("hex")}@pizzeria.local`
      ).toLowerCase();
      const randomSecret = crypto.randomBytes(16).toString("hex");

      user = await prisma.user.create({
        data: {
          name: rawName,
          email: syntheticEmail,
          passwordHash: hashPassword(randomSecret),
          phone,
          role: "cliente",
          points: 0,
        },
        select: userSelect,
      });
    }

    usedOtpChallenges.set(challengeToken, Date.now() + CHALLENGE_TTL_MS);
    verifyOtpRateMap.delete(rateKey);

    const isProduction = process.env.NODE_ENV === "production";
    const configuredDomain = process.env.SESSION_COOKIE_DOMAIN?.trim();
    const maxAge = isProduction
      ? 60 * 60 * 24 * 7
      : 60 * 60 * 24 * 30;

    const response = NextResponse.json(
      { success: true, user },
      { headers: noStoreHeaders }
    );

    response.cookies.set(SESSION_COOKIE_NAME, signSessionUserId(user.id), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: isProduction,
      ...(configuredDomain ? { domain: configuredDomain } : {}),
      maxAge,
    });

    return response;
  } catch (error: unknown) {
    if (getErrorCode(error) === "P2002") {
      const target = getErrorTarget(error);
      if (target.includes("phone")) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Questo numero di telefono è già associato a un altro account.",
            field: "phone",
          },
          { status: 409, headers: noStoreHeaders }
        );
      }
      return NextResponse.json(
        {
          success: false,
          error: "Esiste già un account associato a questi dati.",
          field: "email",
        },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error("Errore POST /api/auth/phone/verify-otp:", error);
    return NextResponse.json(
      { success: false, error: "Errore verifica telefono" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}