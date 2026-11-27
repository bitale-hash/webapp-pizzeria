import { NextResponse } from "next/server";
import { runReEngagementCoupons } from "../../../../../lib/couponAutomation";

export async function POST() {
  try {
    const summary = await runReEngagementCoupons(new Date());
    return NextResponse.json({ success: true, data: summary });
  } catch (err: any) {
    console.error("❌ Errore esecuzione re-engagement coupon:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Errore durante l'assegnazione re-engagement" },
      { status: 500 }
    );
  }
}