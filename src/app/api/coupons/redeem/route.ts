// src/app/api/coupons/redeem/route.ts
import crypto from "crypto";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { getSessionUserId } from "../../../../lib/auth";

const redeemCouponSchema = z.object({
  templateId: z
    .string()
    .trim()
    .min(1, "Template coupon non valido")
    .max(120, "Template coupon non valido")
    .refine(
      (val) =>
        !val.includes("/") && !val.includes("\\") && !val.includes(".."),
      "Template coupon non valido"
    ),
});

type RedeemRateEntry = {
  count: number;
  resetAt: number;
};

const REDEEM_WINDOW_MS = 60 * 1000; // 1 minuto
const REDEEM_MAX_PER_MIN = 20;

const globalForRedeemRate = globalThis as typeof globalThis & {
  __couponRedeemRateMap?: Map<string, RedeemRateEntry>;
};

const couponRedeemRateMap =
  globalForRedeemRate.__couponRedeemRateMap ??
  new Map<string, RedeemRateEntry>();
globalForRedeemRate.__couponRedeemRateMap = couponRedeemRateMap;

export function resetCouponRedeemRateStore(): void {
  couponRedeemRateMap.clear();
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

function checkRedeemRateLimit(key: string, now = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const entry = couponRedeemRateMap.get(key);
  if (!entry || now > entry.resetAt) {
    couponRedeemRateMap.set(key, {
      count: 1,
      resetAt: now + REDEEM_WINDOW_MS,
    });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (entry.count >= REDEEM_MAX_PER_MIN) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

function getPrismaErrorCode(err: unknown): string | undefined {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

function generateRewardCode(): string {
  const randomPart = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `PUNTI-${randomPart}`;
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
    const rateCheck = checkRedeemRateLimit(`user:${userId}|ip:${ip}`);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Troppe richieste di riscatto. Riprova tra poco.",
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

    const parsed = redeemCouponSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Template coupon non valido",
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const { templateId } = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      const template = await tx.couponTemplate.findUnique({
        where: { id: templateId },
      });

      if (
        !template ||
        !template.isActive ||
        template.source !== "REWARD_STORE"
      ) {
        return {
          error: "Coupon non disponibile nel Negozietto Punti",
          status: 400 as const,
        };
      }

      const cost = Number(template.pointsCost ?? 0);
      if (!Number.isFinite(cost) || cost <= 0) {
        return {
          error: "Costo in punti non valido per questo coupon",
          status: 400 as const,
        };
      }

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, points: true },
      });

      if (!user) {
        return { error: "Utente non trovato", status: 404 as const };
      }

      if (user.points < cost) {
        return {
          error: `Punti insufficienti: hai ${user.points} pt, ne servono ${cost} pt`,
          status: 400 as const,
        };
      }

      const updatedUser = await tx.user.update({
        where: {
          id: userId,
          points: { gte: cost },
        },
        data: {
          points: { decrement: cost },
        },
        select: { points: true },
      });

      const validityDays = Math.max(1, Number(template.validityDays ?? 14));
      const expiresAt = new Date(
        Date.now() + validityDays * 24 * 60 * 60 * 1000
      );

      const createdCoupon = await tx.userCoupon.create({
        data: {
          userId,
          couponTemplateId: template.id,
          code: generateRewardCode(),
          discountAmount: template.discountAmount,
          minOrderAmount: template.minOrderAmount ?? 0,
          expiresAt,
        },
        include: {
          couponTemplate: true,
        },
      });

      return {
        status: 201 as const,
        coupon: createdCoupon,
        remainingPoints: updatedUser.points,
      };
    });

    if ("error" in result) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: result.status, headers: noStoreHeaders }
      );
    }

    revalidatePath("/profilo");
    revalidatePath("/coupon");
    revalidatePath("/punti");

    return NextResponse.json(
      {
        success: true,
        data: {
          coupon: result.coupon,
          remainingPoints: result.remainingPoints,
        },
      },
      { status: 201, headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === "P2025") {
      return NextResponse.json(
        {
          success: false,
          error: "Punti insufficienti o utente non aggiornato",
        },
        { status: 400, headers: noStoreHeaders }
      );
    }
    if (code === "P2002") {
      return NextResponse.json(
        {
          success: false,
          error: "Conflitto nella generazione del codice coupon, riprova",
        },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error("❌ ERRORE POST /api/coupons/redeem:", error);
    return NextResponse.json(
      { success: false, error: "Errore durante il riscatto del coupon" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}