//api/coupons/promo/broadcast/route
import { NextResponse } from "next/server";
import { z } from "zod";
import { broadcastPromoCoupon } from "../../../../../lib/couponAutomation";
import { requireApiRole } from "../../../../../lib/auth";

const broadcastPromoSchema = z.object({
  templateId: z
    .string()
    .trim()
    .min(1, "templateId obbligatorio")
    .max(120, "templateId non valido"),
});

export async function POST(request: Request) {
  try {
    const { errorResponse } = await requireApiRole(["admin"]);
    if (errorResponse) return errorResponse;

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido" },
        { status: 400 }
      );
    }

    const parsed = broadcastPromoSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "templateId obbligatorio",
        },
        { status: 400 }
      );
    }

    const summary = await broadcastPromoCoupon(parsed.data.templateId, new Date());
    return NextResponse.json({ success: true, data: summary });
  } catch (err: any) {
    const rawMessage = typeof err?.message === "string" ? err.message : "";
    console.error("❌ Errore broadcast promo coupon:", err);

    if (rawMessage.includes("non trovato")) {
      return NextResponse.json(
        { success: false, error: rawMessage },
        { status: 404 }
      );
    }

    if (rawMessage.includes("non è di tipo PROMO") || rawMessage.includes("non è attivo")) {
      return NextResponse.json(
        { success: false, error: rawMessage },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: false, error: "Errore durante l'invio del coupon promo" },
      { status: 500 }
    );
  }
}