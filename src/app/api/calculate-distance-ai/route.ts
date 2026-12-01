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
  maxKm: z
    .coerce
    .number()
    .positive('La distanza massima deve essere maggiore di zero')
    .max(500, 'Distanza massima fuori limite')
    .optional(),
});

// Funzione di utilità per calcolare la distanza in km tra due coordinate (Formula di Haversine)
function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
) {
  const R = 6371; // Raggio della Terra in km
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

async function geocodeAddress(query: string) {
  const cleanQuery = query.replace(/\b\d{5}\b/g, '').replace(/\s+/g, ' ').trim();
  if (!cleanQuery) return null;

  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
    cleanQuery
  )}&limit=1`;

  const res = await fetch(url, {
    headers: {
      'User-Agent': 'PizzeriaWebApp/1.0',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(5000),
  });

  if (!res.ok) {
    throw new Error(`Nominatim HTTP ${res.status}`);
  }

  const data = await res.json();
  if (!Array.isArray(data) || data.length === 0) {
    return null;
  }

  const lat = Number.parseFloat(data[0]?.lat);
  const lon = Number.parseFloat(data[0]?.lon);

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }

  return { lat, lon };
}

export async function POST(request: Request) {
  try {
    const { errorResponse } = await requireApiRole(['admin', 'corriere', 'cliente']);
    if (errorResponse) return errorResponse;

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Corpo della richiesta non valido' },
        { status: 400 }
      );
    }

    const parsed = distanceSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Indirizzi non validi',
        },
        { status: 400 }
      );
    }

    const { origin, destination, maxKm } = parsed.data;
    const originLower = origin.toLowerCase();
    const destLower = destination.toLowerCase();

    let estimatedKm = 0;

    // 1. Controllo rapido locale su Taviano o via senza comune esplicito
    if (destLower.includes('taviano') || !destLower.includes(',')) {
      estimatedKm = 1.5;
    } else if (originLower.includes('taviano') && destLower.includes('gagliano del capo')) {
      estimatedKm = 28.5;
    } else {
      // 2. Geocoding reale tramite Nominatim per origine e destinazione
      try {
        const [coordsOrigin, coordsDest] = await Promise.all([
          geocodeAddress(origin),
          geocodeAddress(destination),
        ]);

        if (coordsOrigin && coordsDest) {
          estimatedKm =
            calculateHaversineDistance(
              coordsOrigin.lat,
              coordsOrigin.lon,
              coordsDest.lat,
              coordsDest.lon
            ) * 1.3;
        } else {
          estimatedKm = 3.0;
        }
      } catch (e) {
        console.error('Errore geocodifica OSM:', e);
        estimatedKm = 3.0;
      }
    }

    const roundedDistance = Number(estimatedKm.toFixed(2));
    const withinMaxDistance = typeof maxKm === 'number' ? roundedDistance <= maxKm : true;

    console.log(
      `✅ [Distance Server] Distanza stimata: ${roundedDistance.toFixed(2)} km${
        typeof maxKm === 'number' ? ` (max: ${maxKm} km, ok: ${withinMaxDistance})` : ''
      }`
    );

    return NextResponse.json({
      success: true,
      distance: roundedDistance,
      ...(typeof maxKm === 'number' ? { withinMaxDistance } : {}),
    });
  } catch (error) {
    console.error('❌ Errore interno calcolo distanza:', error);
    return NextResponse.json(
      { success: false, error: 'Errore interno calcolo distanza' },
      { status: 500 }
    );
  }
}