//api/coupons/re-engagement/run/route
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { runReEngagementCoupons } from "../../../../../lib/couponAutomation";
import { requireApiRole } from "../../../../../lib/auth";

type ReEngagementRateEntry = {
  count: number;
  resetAt: number;
};

const RE_ENGAGEMENT_WINDOW_MS = 60 * 1000; // 1 minuto
const RE_ENGAGEMENT_MAX_PER_MIN = 10;

const globalForReEngagementRate = globalThis as typeof globalThis & {
  __reEngagementRateMap?: Map<string, ReEngagementRateEntry>;
};

const reEngagementRateMap =
  globalForReEngagementRate.__reEngagementRateMap ??
  new Map<string, ReEngagementRateEntry>();
globalForReEngagementRate.__reEngagementRateMap = reEngagementRateMap;

export function resetReEngagementRateStore(): void {
  reEngagementRateMap.clear();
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

function checkReEngagementRateLimit(key: string, now = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const entry = reEngagementRateMap.get(key);
  if (!entry || now > entry.resetAt) {
    reEngagementRateMap.set(key, {
      count: 1,
      resetAt: now + RE_ENGAGEMENT_WINDOW_MS,
    });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (entry.count >= RE_ENGAGEMENT_MAX_PER_MIN) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export async function POST(request: Request) {
  const noStoreHeaders = { "Cache-Control": "no-store" };

  try {
    const { errorResponse } = await requireApiRole(["admin"]);
    if (errorResponse) return errorResponse;

    const ip = getClientIp(request);
    const rateCheck = checkReEngagementRateLimit(`ip:${ip}`);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Troppe richieste di re-engagement. Riprova tra poco.",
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

    const summary = await runReEngagementCoupons(new Date());

    revalidatePath("/admin/coupons");
    revalidatePath("/admin/gestione-avanzata");

    return NextResponse.json(
      { success: true, data: summary },
      { headers: noStoreHeaders }
    );
  } catch (err: unknown) {
    console.error("❌ Errore esecuzione re-engagement coupon:", err);
    return NextResponse.json(
      {
        success: false,
        error: "Errore durante l'assegnazione re-engagement",
      },
      { status: 500, headers: noStoreHeaders }
    );
  }
}