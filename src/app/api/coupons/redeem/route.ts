// src/app/api/coupons/redeem/route.ts
import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { getSessionUserId } from "../../../../lib/auth";

const redeemCouponSchema = z.object({
  templateId: z
    .string()
    .trim()
    .min(1, "Template coupon non valido")
    .max(120, "Template coupon non valido"),
});

function generateRewardCode(): string {
  const randomPart = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `PUNTI-${randomPart}`;
}

export async function POST(request: Request) {
  try {
    const sessionUserId = await getSessionUserId();
    if (!sessionUserId || typeof sessionUserId !== "string" || !sessionUserId.trim()) {
      return NextResponse.json(
        { success: false, error: "Utente non autenticato" },
        { status: 401 }
      );
    }

    const userId = sessionUserId.trim();

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido" },
        { status: 400 }
      );
    }

    const parsed = redeemCouponSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Template coupon non valido",
        },
        { status: 400 }
      );
    }

    const { templateId } = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      const template = await tx.couponTemplate.findUnique({
        where: { id: templateId },
      });

      if (!template || !template.isActive || template.source !== "REWARD_STORE") {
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
      const expiresAt = new Date(Date.now() + validityDays * 24 * 60 * 60 * 1000);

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
        { status: result.status }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          coupon: result.coupon,
          remainingPoints: result.remainingPoints,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    if (error?.code === "P2025") {
      return NextResponse.json(
        { success: false, error: "Punti insufficienti o utente non aggiornato" },
        { status: 400 }
      );
    }
    if (error?.code === "P2002") {
      return NextResponse.json(
        { success: false, error: "Conflitto nella generazione del codice coupon, riprova" },
        { status: 409 }
      );
    }
    console.error("❌ ERRORE POST /api/coupons/redeem:", error);
    return NextResponse.json(
      { success: false, error: "Errore durante il riscatto del coupon" },
      { status: 500 }
    );
  }
}