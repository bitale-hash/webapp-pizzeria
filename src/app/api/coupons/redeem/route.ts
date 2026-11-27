// src/app/api/coupons/redeem/route.ts
import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { getSessionUserId } from "../../../../lib/auth";

function generateRewardCode(): string {
  const randomPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `PUNTI-${randomPart}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const sessionUserId = await getSessionUserId();
    const userId =
      (typeof body.userId === "string" && body.userId.trim()) ||
      (typeof sessionUserId === "string" && sessionUserId.trim()) ||
      null;
    const templateId =
      typeof body.templateId === "string" ? body.templateId.trim() : "";

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Utente non autenticato" },
        { status: 401 }
      );
    }

    if (!templateId) {
      return NextResponse.json(
        { success: false, error: "Template coupon non valido" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const template = await tx.couponTemplate.findUnique({
        where: { id: templateId },
      });

      if (!template || !template.isActive || template.source !== "REWARD_STORE") {
        return { error: "Coupon non disponibile nel Negozietto Punti", status: 400 as const };
      }

      const cost = Number(template.pointsCost ?? 0);
      if (!Number.isFinite(cost) || cost <= 0) {
        return { error: "Costo in punti non valido per questo coupon", status: 400 as const };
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
        where: { id: userId },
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
    console.error("❌ ERRORE POST /api/coupons/redeem:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Errore durante il riscatto del coupon" },
      { status: 500 }
    );
  }
}