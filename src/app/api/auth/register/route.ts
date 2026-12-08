// src/app/api/auth/register/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import {
  hashPassword,
  SESSION_COOKIE_NAME,
  signSessionUserId,
} from "../../../../lib/auth";
import {
  normalizeEmail,
  normalizePhone,
  validateEmail,
  validateName,
  validatePassword,
  validatePhone,
} from "../../../../lib/validation";

const registerSchema = z.object({
  name: z.string().trim().min(1, "Il nome è obbligatorio.").max(120),
  email: z.string().trim().min(1, "L'email è obbligatoria.").max(150),
  password: z.string().min(1, "La password è obbligatoria.").max(200),
  phone: z.string().trim().max(40).optional().default(""),
});

type RegisterRateEntry = {
  count: number;
  resetAt: number;
};

const globalForRegisterRate = globalThis as typeof globalThis & {
  __registerRateMap?: Map<string, RegisterRateEntry>;
};

const registerRateMap =
  globalForRegisterRate.__registerRateMap ?? new Map<string, RegisterRateEntry>();
globalForRegisterRate.__registerRateMap = registerRateMap;

const REGISTER_WINDOW_MS = 10 * 60 * 1000; // 10 minuti
const REGISTER_MAX_ATTEMPTS = 10;

export function resetRegisterRateLimitStore(): void {
  registerRateMap.clear();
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

function checkRegisterRateLimit(key: string, now = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const entry = registerRateMap.get(key);
  if (!entry || now > entry.resetAt) {
    registerRateMap.set(key, { count: 1, resetAt: now + REGISTER_WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (entry.count >= REGISTER_MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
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

    const parsed = registerSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsed.error.issues[0]?.message ||
            "Dati di registrazione non validi.",
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const ip = getClientIp(request);
    const rateCheck = checkRegisterRateLimit(`ip:${ip}`);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Troppi tentativi di registrazione. Riprova tra qualche minuto.",
        },
        {
          status: 429,
          headers: {
            ...noStoreHeaders,
            "Retry-After": String(rateCheck.retryAfterSeconds),
          },
        }
      );
    }

    const name = parsed.data.name.trim();
    const normalizedEmail = normalizeEmail(parsed.data.email);
    const email = (normalizedEmail ?? parsed.data.email).trim().toLowerCase();
    const password = parsed.data.password;
    const rawNormalizedPhone = normalizePhone(parsed.data.phone);
    const normalizedPhone = rawNormalizedPhone ? rawNormalizedPhone.trim() : "";
    const phone = normalizedPhone || null;

    const nameCheck = validateName(name);
    if (!nameCheck.valid) {
      return NextResponse.json(
        { success: false, error: nameCheck.error },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      return NextResponse.json(
        { success: false, error: emailCheck.error },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const phoneCheck = validatePhone(normalizedPhone, false);
    if (!phoneCheck.valid) {
      return NextResponse.json(
        { success: false, error: phoneCheck.error },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return NextResponse.json(
        { success: false, error: passwordCheck.error },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const existingEmail = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true },
    });

    if (existingEmail) {
      return NextResponse.json(
        {
          success: false,
          error: "Esiste già un account con questa email.",
          field: "email",
        },
        { status: 409, headers: noStoreHeaders }
      );
    }

    if (phone) {
      const candidates = Array.from(
        new Set([phone, parsed.data.phone.trim()].filter(Boolean))
      );
      const existingPhone = await prisma.user.findFirst({
        where: { phone: { in: candidates } },
        select: { id: true },
      });

      if (existingPhone) {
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
    }

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: hashPassword(password),
        phone,
        role: "cliente",
        points: 0,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        points: true,
        lastOrderAt: true,
        createdAt: true,
      },
    });

    const isProduction = process.env.NODE_ENV === "production";
    const configuredDomain = process.env.SESSION_COOKIE_DOMAIN?.trim();
    const maxAge = isProduction
      ? 60 * 60 * 24 * 7 // 7 giorni in produzione
      : 60 * 60 * 24 * 30; // 30 giorni in sviluppo

    const response = NextResponse.json(
      { success: true, user },
      { status: 201, headers: noStoreHeaders }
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
          error: "Esiste già un account con questa email.",
          field: "email",
        },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error("Errore durante la registrazione:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Errore durante la registrazione",
      },
      { status: 500, headers: noStoreHeaders }
    );
  }
}