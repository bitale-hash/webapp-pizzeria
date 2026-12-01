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

// Rate limit in-memory di base per singolo processo (in multi-istanza/produzione usare Redis/DB)
const otpRateMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minuti
const RATE_LIMIT_MAX_ATTEMPTS = 5;

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = otpRateMap.get(key);
  if (!entry || now > entry.resetAt) {
    otpRateMap.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido." },
        { status: 400 }
      );
    }

    const parsed = sendOtpSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Numero di telefono non valido.",
        },
        { status: 400 }
      );
    }

    const phone = normalizePhone(parsed.data.phone);

    const check = validatePhone(phone, true);
    if (!check.valid) {
      return NextResponse.json(
        { success: false, error: check.error },
        { status: 400 }
      );
    }

    const forwardedFor = request.headers.get("x-forwarded-for");
    const ip = forwardedFor?.split(",")[0]?.trim() || "unknown";
    if (!checkRateLimit(`phone:${phone}`) || !checkRateLimit(`ip:${ip}`)) {
      return NextResponse.json(
        {
          success: false,
          error: "Troppi tentativi di invio codice. Riprova tra qualche minuto.",
        },
        { status: 429 }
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
          error: "Accesso tramite codice SMS non ancora attivo in produzione.",
        },
        { status: 503 }
      );
    }

    const existing = await prisma.user.findFirst({
      where: { phone },
      select: { id: true, name: true },
    });

    const code = generateOtpCode();
    const challengeToken = signOtpChallenge(phone, code);

    return NextResponse.json({
      success: true,
      phone,
      isNewUser: !existing,
      challengeToken,
      devCode: code,
    });
  } catch (error) {
    console.error("Errore POST /api/auth/phone/send-otp:", error);
    return NextResponse.json(
      { success: false, error: "Errore invio codice SMS" },
      { status: 500 }
    );
  }
}