// src/app/api/coupons/validate/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { getSessionUserId } from "../../../../lib/auth";

const validateCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Inserisci un codice coupon")
    .max(64, "Codice coupon non valido")
    .transform((val) => val.toUpperCase()),
  orderSubtotal: z.coerce
    .number()
    .finite("Totale ordine non valido per applicare il coupon")
    .positive("Totale ordine non valido per applicare il coupon")
    .max(100000, "Totale ordine fuori limite"),
});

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

    const parsed = validateCouponSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsed.error.issues[0]?.message ||
            "Dati non validi per la validazione del coupon",
        },
        { status: 400 }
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
  } catch (error) {
    console.error("❌ ERRORE POST /api/coupons/validate:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Errore durante la validazione del coupon",
      },
      { status: 500 }
    );
  }
}