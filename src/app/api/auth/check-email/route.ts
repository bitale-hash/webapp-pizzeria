// src/app/api/auth/check-email/route  
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { normalizeEmail, validateEmail } from "../../../../lib/validation";

const checkEmailSchema = z.object({
  email: z.string().trim().min(1, "Inserisci un indirizzo email.").max(150),
});

// Rate limit in-memory di base per singolo processo (in multi-istanza/serverless valutare store condiviso)
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minuti
const RATE_LIMIT_MAX_ATTEMPTS = 20;
const checkEmailRateMap = new Map<string, { count: number; resetAt: number }>();

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function getClientKey(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return `check-email:${realIp}`;

  const forwardedFor = request.headers.get("x-forwarded-for");
  const firstIp = forwardedFor?.split(",")[0]?.trim();
  return `check-email:${firstIp || "unknown"}`;
}

function consumeRateLimit(
  key: string,
  now: number = Date.now()
): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  for (const [k, v] of checkEmailRateMap.entries()) {
    if (now > v.resetAt) {
      checkEmailRateMap.delete(k);
    }
  }

  const entry = checkEmailRateMap.get(key);
  if (!entry || now > entry.resetAt) {
    checkEmailRateMap.set(key, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (entry.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((entry.resetAt - now) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export async function POST(request: Request) {
  try {
    const rate = consumeRateLimit(getClientKey(request));
    if (!rate.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Troppi tentativi. Riprova tra qualche minuto.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rate.retryAfterSeconds),
          },
        }
      );
    }

    const rawBody = await request.json().catch(() => null);
    if (!isPlainRecord(rawBody)) {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido." },
        { status: 400 }
      );
    }

    const parsed = checkEmailSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Email non valida.",
        },
        { status: 400 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const check = validateEmail(email);
    if (!check.valid) {
      return NextResponse.json(
        { success: false, error: check.error },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true },
    });

    return NextResponse.json({
      success: true,
      exists: Boolean(user),
    });
  } catch (error) {
    console.error("Errore POST /api/auth/check-email:", error);
    return NextResponse.json(
      { success: false, error: "Errore controllo email" },
      { status: 500 }
    );
  }
}