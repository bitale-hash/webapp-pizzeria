//api/coupons/re-engagement/run/route
import { NextResponse } from "next/server";
import { runReEngagementCoupons } from "../../../../../lib/couponAutomation";
import { requireApiRole } from "../../../../../lib/auth";

export async function POST() {
  try {
    const { errorResponse } = await requireApiRole(["admin"]);
    if (errorResponse) return errorResponse;

    const summary = await runReEngagementCoupons(new Date());
    return NextResponse.json({ success: true, data: summary });
  } catch (err) {
    console.error("❌ Errore esecuzione re-engagement coupon:", err);
    return NextResponse.json(
      {
        success: false,
        error: "Errore durante l'assegnazione re-engagement",
      },
      { status: 500 }
    );
  }
}