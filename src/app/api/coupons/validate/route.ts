// src/app/api/coupons/validate/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { getSessionUserId } from "../../../../lib/auth";

const strictOrderSubtotalSchema = z.union([
  z
    .number()
    .finite("Totale ordine non valido per applicare il coupon")
    .positive("Totale ordine non valido per applicare il coupon")
    .max(100000, "Totale ordine fuori limite"),
  z
    .string()
    .trim()
    .min(1, "Totale ordine non valido per applicare il coupon")
    .regex(/^\d+(\.\d+)?$/, "Totale ordine non valido per applicare il coupon")
    .transform((v) => Number(v))
    .refine(
      (n) => Number.isFinite(n) && n > 0 && n <= 100000,
      "Totale ordine non valido per applicare il coupon"
    ),
]);

const validateCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Inserisci un codice coupon")
    .max(64, "Codice coupon non valido")
    .transform((val) => val.toUpperCase()),
  orderSubtotal: strictOrderSubtotalSchema,
});

type ValidateRateEntry = {
  count: number;
  resetAt: number;
};

const VALIDATE_WINDOW_MS = 60 * 1000; // 1 minuto
const VALIDATE_MAX_PER_MIN = 30;

const globalForValidateRate = globalThis as typeof globalThis & {
  __couponValidateRateMap?: Map<string, ValidateRateEntry>;
};

const couponValidateRateMap =
  globalForValidateRate.__couponValidateRateMap ??
  new Map<string, ValidateRateEntry>();
globalForValidateRate.__couponValidateRateMap = couponValidateRateMap;

export function resetCouponValidateRateStore(): void {
  couponValidateRateMap.clear();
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

function checkValidateRateLimit(key: string, now = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const entry = couponValidateRateMap.get(key);
  if (!entry || now > entry.resetAt) {
    couponValidateRateMap.set(key, {
      count: 1,
      resetAt: now + VALIDATE_WINDOW_MS,
    });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (entry.count >= VALIDATE_MAX_PER_MIN) {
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
    const sessionUserId = await getSessionUserId();
    if (
      !sessionUserId ||
      typeof sessionUserId !== "string" ||
      !sessionUserId.trim()
    ) {
      return NextResponse.json(
        { success: false, error: "Utente non autenticato" },
        { status: 401, headers: noStoreHeaders }
      );
    }

    const userId = sessionUserId.trim();
    const ip = getClientIp(request);
    const rateCheck = checkValidateRateLimit(`user:${userId}|ip:${ip}`);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Troppi tentativi di validazione coupon. Riprova tra poco.",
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

    const rawBody = await request.json().catch(() => null);
    if (!isPlainRecord(rawBody)) {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido" },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const parsed = validateCouponSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsed.error.issues[0]?.message ||
            "Dati non validi per la validazione del coupon",
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const { code, orderSubtotal } = parsed.data;

    const coupon = await prisma.userCoupon.findFirst({
      where: {
        code,
        userId,
      },
      include: {
        couponTemplate: true,
      },
    });

    if (!coupon) {
      return NextResponse.json(
        {
          success: false,
          error: "Coupon non trovato o non associato al tuo account",
        },
        { status: 404, headers: noStoreHeaders }
      );
    }

    if (coupon.couponTemplate && coupon.couponTemplate.isActive === false) {
      return NextResponse.json(
        { success: false, error: "Questo coupon non è più attivo" },
        { status: 400, headers: noStoreHeaders }
      );
    }

    if (coupon.usedAt) {
      return NextResponse.json(
        { success: false, error: "Questo coupon è già stato utilizzato" },
        { status: 400, headers: noStoreHeaders }
      );
    }

    if (
      coupon.expiresAt &&
      new Date(coupon.expiresAt).getTime() <= Date.now()
    ) {
      return NextResponse.json(
        { success: false, error: "Questo coupon è scaduto" },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const minOrderAmount = Number(coupon.minOrderAmount ?? 0);
    if (orderSubtotal < minOrderAmount) {
      return NextResponse.json(
        {
          success: false,
          error: `Spesa minima non raggiunta: servono almeno €${minOrderAmount.toFixed(2)}`,
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const discountAmount = Number(coupon.discountAmount ?? 0);
    const effectiveDiscount = Number(
      Math.min(orderSubtotal, Math.max(0, discountAmount)).toFixed(2)
    );

    return NextResponse.json(
      {
        success: true,
        data: {
          id: String(coupon.id),
          code: coupon.code,
          title: coupon.couponTemplate?.title || coupon.code,
          discountAmount,
          effectiveDiscount,
          minOrderAmount,
          expiresAt: coupon.expiresAt,
        },
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error("❌ ERRORE POST /api/coupons/validate:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Errore durante la validazione del coupon",
      },
      { status: 500, headers: noStoreHeaders }
    );
  }
}