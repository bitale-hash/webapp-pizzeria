// src/app/api/auth/phone/send-otp/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../../lib/prisma";
import { normalizePhone, validatePhone } from "../../../../../lib/validation";
import { generateOtpCode, signOtpChallenge } from "../../../../../lib/otp";

const sendOtpSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(1, "Inserisci un numero di telefono.")
    .max(40, "Numero di telefono troppo lungo."),
});

type OtpRateEntry = {
  count: number;
  resetAt: number;
};

const globalForOtpRate = globalThis as typeof globalThis & {
  __otpRateMap?: Map<string, OtpRateEntry>;
};

const otpRateMap = globalForOtpRate.__otpRateMap ?? new Map<string, OtpRateEntry>();
globalForOtpRate.__otpRateMap = otpRateMap;

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minuti
const RATE_LIMIT_MAX_ATTEMPTS = 5;

export function resetPhoneOtpRateLimitStore(): void {
  otpRateMap.clear();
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
  return realIp || "unknown";
}

function checkRateLimit(key: string, now = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const entry = otpRateMap.get(key);
  if (!entry || now > entry.resetAt) {
    otpRateMap.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (entry.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

function isAccountDisabled(user: Record<string, unknown>): boolean {
  if ("isActive" in user && user.isActive === false) {
    return true;
  }
  if ("blockedAt" in user && Boolean(user.blockedAt)) {
    return true;
  }
  return false;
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

    const parsed = sendOtpSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsed.error.issues[0]?.message ||
            "Numero di telefono non valido.",
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const rawNormalized = normalizePhone(parsed.data.phone);
    const phone = (rawNormalized ?? parsed.data.phone).trim();

    const check = validatePhone(phone, true);
    if (!check.valid) {
      return NextResponse.json(
        { success: false, error: check.error },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const ip = getClientIp(request);
    const phoneLimit = checkRateLimit(`phone:${phone}`);
    const ipLimit = checkRateLimit(`ip:${ip}`);

    if (!phoneLimit.allowed || !ipLimit.allowed) {
      const retryAfter = Math.max(
        phoneLimit.retryAfterSeconds,
        ipLimit.retryAfterSeconds,
        1
      );
      return NextResponse.json(
        {
          success: false,
          error:
            "Troppi tentativi di invio codice. Riprova tra qualche minuto.",
        },
        {
          status: 429,
          headers: {
            ...noStoreHeaders,
            "Retry-After": String(retryAfter),
          },
        }
      );
    }

    const isDev = process.env.NODE_ENV !== "production";

    if (!isDev) {
      // TODO: collegare provider SMS reale (es. Twilio) prima di abilitare l'OTP in produzione.
      console.warn(
        `[OTP] Invio SMS non configurato in produzione per ${phone}.`
      );
      return NextResponse.json(
        {
          success: false,
          error:
            "Accesso tramite codice SMS non ancora attivo in produzione.",
        },
        { status: 503, headers: noStoreHeaders }
      );
    }

    const existing = await prisma.user.findFirst({
      where: { phone },
      select: { id: true, name: true },
    });

    if (existing && isAccountDisabled(existing as Record<string, unknown>)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Questo account è stato disattivato. Contatta il gestore del locale.",
        },
        { status: 403, headers: noStoreHeaders }
      );
    }

    const code = generateOtpCode();
    const challengeToken = signOtpChallenge(phone, code);

    return NextResponse.json(
      {
        success: true,
        phone,
        isNewUser: !existing,
        challengeToken,
        devCode: code,
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error("Errore POST /api/auth/phone/send-otp:", error);
    return NextResponse.json(
      { success: false, error: "Errore invio codice SMS" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}