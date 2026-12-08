// src/app/api/cron/cleanup/route.ts
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { cleanupCompletedOrders } from '../../../../lib/cleanupOrders';

type CronRateEntry = {
  count: number;
  resetAt: number;
};

const CRON_WINDOW_MS = 60 * 1000; // 1 minuto
const CRON_MAX_PER_MIN = 30;

const globalForCronRate = globalThis as typeof globalThis & {
  __cronCleanupRateMap?: Map<string, CronRateEntry>;
};

const cronCleanupRateMap =
  globalForCronRate.__cronCleanupRateMap ?? new Map<string, CronRateEntry>();
globalForCronRate.__cronCleanupRateMap = cronCleanupRateMap;

export function resetCronCleanupRateStore(): void {
  cronCleanupRateMap.clear();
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

function checkCronRateLimit(key: string, now = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const entry = cronCleanupRateMap.get(key);
  if (!entry || now > entry.resetAt) {
    cronCleanupRateMap.set(key, {
      count: 1,
      resetAt: now + CRON_WINDOW_MS,
    });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (entry.count >= CRON_MAX_PER_MIN) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

function isValidCronSecret(authHeader: string | null, secret: string): boolean {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return false;
  }

  const providedToken = authHeader.slice('Bearer '.length).trim();
  const expectedToken = secret.trim();

  if (!providedToken || !expectedToken) {
    return false;
  }

  const providedBuf = Buffer.from(providedToken, 'utf8');
  const expectedBuf = Buffer.from(expectedToken, 'utf8');

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

async function handleCleanup(request: Request) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const ip = getClientIp(request);
    const rateCheck = checkCronRateLimit(`ip:${ip}`);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: 'Troppe richieste cron. Riprova tra poco.',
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

    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret) {
      if (process.env.NODE_ENV === 'production') {
        console.error('❌ CRON_SECRET non configurato in produzione');
        return NextResponse.json(
          { success: false, error: 'Configurazione cron mancante' },
          { status: 500, headers: noStoreHeaders }
        );
      }
    } else {
      const authHeader = request.headers.get('authorization');
      if (!isValidCronSecret(authHeader, cronSecret)) {
        return NextResponse.json(
          { success: false, error: 'Non autorizzato' },
          { status: 401, headers: noStoreHeaders }
        );
      }
    }

    const result = await cleanupCompletedOrders();
    const recordResult =
      typeof result === 'object' && result !== null
        ? (result as Record<string, unknown>)
        : {};

    return NextResponse.json(
      {
        ...recordResult,
        success:
          typeof recordResult.success === 'boolean'
            ? recordResult.success
            : true,
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('❌ Errore cron cleanup:', error);
    return NextResponse.json(
      { success: false, error: 'Errore interno' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

export async function GET(request: Request) {
  return handleCleanup(request);
}

export async function POST(request: Request) {
  return handleCleanup(request);
}