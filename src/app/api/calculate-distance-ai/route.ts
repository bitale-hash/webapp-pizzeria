// src/app/api/calculate-distance-ai/route.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireApiRole } from '../../../lib/auth';

const distanceSchema = z.object({
  origin: z
    .string()
    .trim()
    .min(2, 'Indirizzo di origine troppo breve')
    .max(300, 'Indirizzo di origine troppo lungo'),
  destination: z
    .string()
    .trim()
    .min(2, 'Indirizzo di destinazione troppo breve')
    .max(300, 'Indirizzo di destinazione troppo lungo'),
  maxKm: z.coerce
    .number()
    .positive('La distanza massima deve essere maggiore di zero')
    .max(500, 'Distanza massima fuori limite')
    .optional(),
});

type GeocodeCoords = { lat: number; lon: number };
type CacheEntry = { coords: GeocodeCoords | null; expiresAt: number };
type DistanceRateEntry = { count: number; resetAt: number };

const GEOCODE_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 ore
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minuto
const RATE_LIMIT_MAX_PER_MIN = 30;

const globalForDistance = globalThis as typeof globalThis & {
  __geocodeCache?: Map<string, CacheEntry>;
  __distanceRateMap?: Map<string, DistanceRateEntry>;
};

const geocodeCache =
  globalForDistance.__geocodeCache ?? new Map<string, CacheEntry>();
globalForDistance.__geocodeCache = geocodeCache;

const distanceRateMap =
  globalForDistance.__distanceRateMap ?? new Map<string, DistanceRateEntry>();
globalForDistance.__distanceRateMap = distanceRateMap;

export function resetDistanceStores(): void {
  geocodeCache.clear();
  distanceRateMap.clear();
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

function checkDistanceRateLimit(ip: string, now = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const entry = distanceRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    distanceRateMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (entry.count >= RATE_LIMIT_MAX_PER_MIN) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

// Formula di Haversine per calcolare la distanza in linea d'aria in km tra due coordinate
function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

async function geocodeAddress(
  query: string,
  now = Date.now()
): Promise<GeocodeCoords | null> {
  const cleanQuery = query
    .replace(/\b\d{5}\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleanQuery) return null;

  const cacheKey = cleanQuery.toLowerCase();
  const cached = geocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.coords;
  }

  const userAgent =
    process.env.GEOCODER_USER_AGENT?.trim() || 'LocaleDeliveryApp/1.0';
  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
    cleanQuery
  )}&limit=1`;

  const res = await fetch(url, {
    headers: {
      'User-Agent': userAgent,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(5000),
  });

  if (!res.ok) {
    throw new Error(`Nominatim HTTP ${res.status}`);
  }

  const data = await res.json();
  if (!Array.isArray(data) || data.length === 0) {
    geocodeCache.set(cacheKey, {
      coords: null,
      expiresAt: now + GEOCODE_CACHE_TTL_MS,
    });
    return null;
  }

  const lat = Number.parseFloat(String(data[0]?.lat ?? ''));
  const lon = Number.parseFloat(String(data[0]?.lon ?? ''));

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    geocodeCache.set(cacheKey, {
      coords: null,
      expiresAt: now + GEOCODE_CACHE_TTL_MS,
    });
    return null;
  }

  const coords = { lat, lon };
  geocodeCache.set(cacheKey, {
    coords,
    expiresAt: now + GEOCODE_CACHE_TTL_MS,
  });
  return coords;
}

export async function POST(request: Request) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole([
      'admin',
      'corriere',
      'cliente',
    ]);
    if (errorResponse) return errorResponse;

    const ip = getClientIp(request);
    const rateCheck = checkDistanceRateLimit(ip);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: 'Troppe richieste di calcolo distanza. Riprova tra poco.',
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

    const parsed = distanceSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Indirizzi non validi',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const { origin, destination, maxKm } = parsed.data;
    let estimatedKm = 3.0;

    try {
      const [coordsOrigin, coordsDest] = await Promise.all([
        geocodeAddress(origin),
        geocodeAddress(destination),
      ]);

      if (coordsOrigin && coordsDest) {
        // Fattore stradale indicativo 1.3 sulla distanza in linea d'aria
        estimatedKm =
          calculateHaversineDistance(
            coordsOrigin.lat,
            coordsOrigin.lon,
            coordsDest.lat,
            coordsDest.lon
          ) * 1.3;
      }
    } catch (e: unknown) {
      console.error('Errore geocodifica OSM:', e);
      estimatedKm = 3.0;
    }

    const roundedDistance = Number(estimatedKm.toFixed(2));
    const withinMaxDistance =
      typeof maxKm === 'number' ? roundedDistance <= maxKm : true;

    return NextResponse.json(
      {
        success: true,
        distance: roundedDistance,
        ...(typeof maxKm === 'number' ? { withinMaxDistance } : {}),
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('❌ Errore interno calcolo distanza:', error);
    return NextResponse.json(
      { success: false, error: 'Errore interno calcolo distanza' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}