//api/coupons/promo/broadcast/route
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { broadcastPromoCoupon } from "../../../../../lib/couponAutomation";
import { requireApiRole } from "../../../../../lib/auth";

const broadcastPromoSchema = z.object({
  templateId: z
    .string()
    .trim()
    .min(1, "templateId obbligatorio")
    .max(120, "templateId non valido")
    .refine(
      (val) =>
        !val.includes("/") && !val.includes("\\") && !val.includes(".."),
      "templateId non valido"
    ),
});

type BroadcastRateEntry = {
  count: number;
  resetAt: number;
};

const BROADCAST_WINDOW_MS = 60 * 1000; // 1 minuto
const BROADCAST_MAX_PER_MIN = 10;

const globalForBroadcastRate = globalThis as typeof globalThis & {
  __promoBroadcastRateMap?: Map<string, BroadcastRateEntry>;
};

const promoBroadcastRateMap =
  globalForBroadcastRate.__promoBroadcastRateMap ??
  new Map<string, BroadcastRateEntry>();
globalForBroadcastRate.__promoBroadcastRateMap = promoBroadcastRateMap;

export function resetPromoBroadcastRateStore(): void {
  promoBroadcastRateMap.clear();
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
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

function checkBroadcastRateLimit(key: string, now = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const entry = promoBroadcastRateMap.get(key);
  if (!entry || now > entry.resetAt) {
    promoBroadcastRateMap.set(key, {
      count: 1,
      resetAt: now + BROADCAST_WINDOW_MS,
    });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (entry.count >= BROADCAST_MAX_PER_MIN) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    const msg = (err as { message?: unknown }).message;
    return typeof msg === "string" ? msg : "";
  }
  return "";
}

export async function POST(request: Request) {
  const noStoreHeaders = { "Cache-Control": "no-store" };

  try {
    const { errorResponse } = await requireApiRole(["admin"]);
    if (errorResponse) return errorResponse;

    const ip = getClientIp(request);
    const rateCheck = checkBroadcastRateLimit(`ip:${ip}`);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Troppe richieste di invio promo. Riprova tra poco.",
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

    const rawBody = await request.json().catch(() => null);
    if (!isPlainRecord(rawBody)) {
      return NextResponse.json(
        { success: false, error: "Corpo della richiesta non valido" },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const parsed = broadcastPromoSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "templateId obbligatorio",
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const summary = await broadcastPromoCoupon(
      parsed.data.templateId,
      new Date()
    );

    revalidatePath("/admin/coupons");
    revalidatePath("/admin/gestione-avanzata");

    return NextResponse.json(
      { success: true, data: summary },
      { headers: noStoreHeaders }
    );
  } catch (err: unknown) {
    const rawMessage = getErrorMessage(err);
    console.error("❌ Errore broadcast promo coupon:", err);

    if (rawMessage.includes("non trovato")) {
      return NextResponse.json(
        { success: false, error: rawMessage },
        { status: 404, headers: noStoreHeaders }
      );
    }

    if (
      rawMessage.includes("non è di tipo PROMO") ||
      rawMessage.includes("non è attivo")
    ) {
      return NextResponse.json(
        { success: false, error: rawMessage },
        { status: 400, headers: noStoreHeaders }
      );
    }

    return NextResponse.json(
      { success: false, error: "Errore durante l'invio del coupon promo" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}