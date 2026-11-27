// src/app/api/coupons/validate/route.ts
import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { getSessionUserId } from "../../../../lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const sessionUserId = await getSessionUserId();
    const userId =
      (typeof body.userId === "string" && body.userId.trim()) ||
      (typeof sessionUserId === "string" && sessionUserId.trim()) ||
      null;

    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    const orderSubtotal = Number(body.orderSubtotal ?? 0);

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Utente non autenticato" },
        { status: 401 }
      );
    }

    if (!code) {
      return NextResponse.json(
        { success: false, error: "Inserisci un codice coupon" },
        { status: 400 }
      );
    }

    if (!Number.isFinite(orderSubtotal) || orderSubtotal <= 0) {
      return NextResponse.json(
        { success: false, error: "Totale ordine non valido per applicare il coupon" },
        { status: 400 }
      );
    }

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
        { success: false, error: "Coupon non trovato o non associato al tuo account" },
        { status: 404 }
      );
    }

    if (coupon.usedAt) {
      return NextResponse.json(
        { success: false, error: "Questo coupon è già stato utilizzato" },
        { status: 400 }
      );
    }

    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= Date.now()) {
      return NextResponse.json(
        { success: false, error: "Questo coupon è scaduto" },
        { status: 400 }
      );
    }

    const minOrderAmount = Number(coupon.minOrderAmount ?? 0);
    if (orderSubtotal < minOrderAmount) {
      return NextResponse.json(
        {
          success: false,
          error: `Spesa minima non raggiunta: servono almeno €${minOrderAmount.toFixed(2)}`,
        },
        { status: 400 }
      );
    }

    const discountAmount = Number(coupon.discountAmount ?? 0);
    const effectiveDiscount = Number(
      Math.min(orderSubtotal, Math.max(0, discountAmount)).toFixed(2)
    );

    return NextResponse.json({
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
    });
  } catch (error: any) {
    console.error("❌ ERRORE POST /api/coupons/validate:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Errore durante la validazione del coupon" },
      { status: 500 }
    );
  }
}