import { NextResponse } from "next/server";
import { broadcastPromoCoupon } from "../../../../../lib/couponAutomation";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const templateId = typeof body?.templateId === "string" ? body.templateId.trim() : "";

    if (!templateId) {
      return NextResponse.json(
        { success: false, error: "templateId obbligatorio" },
        { status: 400 }
      );
    }

    const summary = await broadcastPromoCoupon(templateId, new Date());
    return NextResponse.json({ success: true, data: summary });
  } catch (err: any) {
    const message = err?.message || "Errore durante l'invio del coupon promo";
    const status = message.includes("non trovato")
      ? 404
      : message.includes("non è di tipo PROMO") || message.includes("non è attivo")
        ? 400
        : 500;
    console.error("❌ Errore broadcast promo coupon:", err);
    return NextResponse.json({ success: false, error: message }, { status });
  }
}