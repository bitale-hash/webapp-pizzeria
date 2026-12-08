//api/orders/delay-all/route.ts
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

const strictMinutesSchema = z.union([
  z
    .number()
    .int('I minuti devono essere un numero intero')
    .min(1, 'Inserisci almeno 1 minuto')
    .max(240, 'Il ritardo massimo consentito è di 240 minuti'),
  z
    .string()
    .trim()
    .min(1, 'Inserisci almeno 1 minuto')
    .regex(/^\d+$/, 'I minuti devono essere un numero intero')
    .transform((val) => Number(val))
    .refine(
      (n) => Number.isSafeInteger(n) && n >= 1 && n <= 240,
      'Il ritardo massimo consentito è di 240 minuti'
    ),
]);

const delayAllOrdersSchema = z.object({
  minutes: strictMinutesSchema.optional().default(15),
});

type DelayAllRateEntry = {
  count: number;
  resetAt: number;
};

const DELAY_ALL_WINDOW_MS = 60 * 1000; // 1 minuto
const DELAY_ALL_MAX_PER_MIN = 20;

const globalForDelayAllRate = globalThis as typeof globalThis & {
  __ordersDelayAllRateMap?: Map<string, DelayAllRateEntry>;
};

const ordersDelayAllRateMap =
  globalForDelayAllRate.__ordersDelayAllRateMap ??
  new Map<string, DelayAllRateEntry>();
globalForDelayAllRate.__ordersDelayAllRateMap = ordersDelayAllRateMap;

export function resetOrdersDelayAllRateStore(): void {
  ordersDelayAllRateMap.clear();
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  return realIp || 'unknown';
}

function checkDelayAllRateLimit(key: string, now = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const entry = ordersDelayAllRateMap.get(key);
  if (!entry || now > entry.resetAt) {
    ordersDelayAllRateMap.set(key, {
      count: 1,
      resetAt: now + DELAY_ALL_WINDOW_MS,
    });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (entry.count >= DELAY_ALL_MAX_PER_MIN) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

function addMinutesToTimeString(
  timeStr: string,
  minutesToAdd: number
): string | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(timeStr.trim());
  if (!match) return null;

  const hours = Number(match[1]);
  const mins = Number(match[2]);
  const totalMinutes = (hours * 60 + mins + minutesToAdd) % (24 * 60);
  const normalizedMinutes = (totalMinutes + 24 * 60) % (24 * 60);

  const nextHours = String(Math.floor(normalizedMinutes / 60)).padStart(
    2,
    '0'
  );
  const nextMins = String(normalizedMinutes % 60).padStart(2, '0');

  return `${nextHours}:${nextMins}`;
}

export async function POST(request: Request) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['pizzaiolo', 'admin']);
    if (errorResponse) return errorResponse;

    const ip = getClientIp(request);
    const rateCheck = checkDelayAllRateLimit(`ip:${ip}`);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: 'Troppe richieste di posticipo ordini. Riprova tra poco.',
        },
        {
          status: 429,
          headers: {
            ...noStoreHeaders,
            'Retry-After': String(rateCheck.retryAfterSeconds),
          },
        }
      );
    }

    const rawBody = await request.json().catch(() => null);
    if (!isPlainRecord(rawBody)) {
      return NextResponse.json(
        { success: false, error: 'Corpo della richiesta non valido' },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const parsed = delayAllOrdersSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Parametri non validi',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const minutesToAdd = parsed.data.minutes;

    const updatedCount = await prisma.$transaction(async (tx) => {
      const activeOrders = await tx.order.findMany({
        where: {
          status: { notIn: ['ready', 'completed', 'delivering'] },
        },
        select: {
          id: true,
          pickupTime: true,
        },
      });

      for (const order of activeOrders) {
        let newPickupTime = order.pickupTime;

        if (
          typeof newPickupTime === 'string' &&
          newPickupTime.trim() !== '' &&
          newPickupTime !== 'ASAP'
        ) {
          const computedTime = addMinutesToTimeString(
            newPickupTime,
            minutesToAdd
          );
          if (computedTime) {
            newPickupTime = computedTime;
          }
        }

        await tx.order.update({
          where: { id: order.id },
          data: { pickupTime: newPickupTime },
        });
      }

      return activeOrders.length;
    });

    revalidatePath('/cucina');
    revalidatePath('/admin/orders');
    revalidatePath('/ordini');

    return NextResponse.json(
      {
        success: true,
        updatedCount,
        minutes: minutesToAdd,
        message: `Tutti gli ${updatedCount} ordini attivi sono stati posticipati di ${minutesToAdd} minuti.`,
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('❌ ERRORE POST /api/orders/delay-all:', error);
    return NextResponse.json(
      { success: false, error: 'Impossibile posticipare gli ordini' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}