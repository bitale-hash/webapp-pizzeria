// src/app/api/coupon-templates/route.ts
import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";

function serializeTemplate(c: any) {
  return {
    id: String(c.id),
    title: c.title,
    description: c.description ?? null,
    discountAmount: Number(c.discountAmount),
    minOrderAmount: Number(c.minOrderAmount ?? 0),
    validityDays: Number(c.validityDays ?? 14),
    source: c.source,
    pointsCost: c.pointsCost ?? null,
    inactiveDays: c.inactiveDays ?? null,
    cooldownDays: c.cooldownDays ?? null,
    isActive: Boolean(c.isActive),
  };
}

function generatePromoCode(index: number): string {
  const randomPart = Math.random().toString(36).substring(2, 7).toUpperCase();
  const suffix = String(index + 1).padStart(2, "0");
  return `PROMO-${randomPart}-${suffix}`;
}

export async function GET() {
  try {
    const list = await prisma.couponTemplate.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({
      success: true,
      data: list.map(serializeTemplate),
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Errore nel caricamento dei coupon" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const title = String(body.title ?? "").trim();
    const discountAmount = Number(body.discountAmount);
    const source = body.source as "REWARD_STORE" | "RE_ENGAGEMENT" | "PROMO";

    if (!title || !Number.isFinite(discountAmount) || discountAmount <= 0) {
      return NextResponse.json(
        { success: false, error: "Titolo o valore del coupon non validi" },
        { status: 400 }
      );
    }

    const validSource: "REWARD_STORE" | "RE_ENGAGEMENT" | "PROMO" =
      source === "REWARD_STORE" || source === "RE_ENGAGEMENT" || source === "PROMO"
        ? source
        : "REWARD_STORE";

    const isActive = body.isActive !== undefined ? Boolean(body.isActive) : true;
    const validityDays = Number.isFinite(Number(body.validityDays))
      ? Math.max(1, Math.round(Number(body.validityDays)))
      : 14;

    const { created, assignedCount } = await prisma.$transaction(async (tx) => {
      const template = await tx.couponTemplate.create({
        data: {
          title,
          description: body.description ? String(body.description).trim() : null,
          discountAmount,
          minOrderAmount: Number.isFinite(Number(body.minOrderAmount))
            ? Math.max(0, Number(body.minOrderAmount))
            : 0,
          validityDays,
          source: validSource,
          pointsCost:
            validSource === "REWARD_STORE"
              ? Number.isFinite(Number(body.pointsCost))
                ? Math.round(Number(body.pointsCost))
                : 250
              : null,
          inactiveDays:
            validSource === "RE_ENGAGEMENT"
              ? Number.isFinite(Number(body.inactiveDays))
                ? Math.round(Number(body.inactiveDays))
                : 30
              : null,
          cooldownDays:
            validSource === "RE_ENGAGEMENT"
              ? Number.isFinite(Number(body.cooldownDays))
                ? Math.round(Number(body.cooldownDays))
                : 90
              : null,
          isActive,
        },
      });

      let count = 0;

      if (template.source === "PROMO" && template.isActive) {
        const clients = await tx.user.findMany({
          where: { role: "cliente" },
          select: { id: true },
        });

        if (clients.length > 0) {
          const expiresAt = new Date(
            Date.now() + Math.max(1, template.validityDays) * 24 * 60 * 60 * 1000
          );

          await tx.userCoupon.createMany({
            data: clients.map((client, index) => ({
              userId: client.id,
              couponTemplateId: template.id,
              code: generatePromoCode(index),
              discountAmount: template.discountAmount,
              minOrderAmount: template.minOrderAmount,
              expiresAt,
            })),
          });

          count = clients.length;
        }
      }

      return { created: template, assignedCount: count };
    });

    return NextResponse.json(
      {
        success: true,
        data: serializeTemplate(created),
        assignedCount,
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || "Errore nella creazione del coupon" },
      { status: 500 }
    );
  }
}