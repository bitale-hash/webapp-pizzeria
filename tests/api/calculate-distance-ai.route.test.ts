//tests/api/calculate-distance-ai.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    requireApiRole: vi.fn(),
    fetchMock: vi.fn(),
  };
});

vi.mock('../../src/lib/auth', () => ({
  requireApiRole: mocks.requireApiRole,
}));

import {
  POST,
  resetDistanceStores,
} from '../../src/app/api/calculate-distance-ai/route';

function makeReq(body?: unknown, ip = '192.168.50.10') {
  return new Request('http://localhost:3000/api/calculate-distance-ai', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-forwarded-for': ip,
    },
    body:
      body !== undefined
        ? typeof body === 'string'
          ? body
          : JSON.stringify(body)
        : undefined,
  });
}

describe('API /api/calculate-distance-ai', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetDistanceStores();
    vi.stubGlobal('fetch', mocks.fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('propaga errorResponse se il ruolo non è autorizzato', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Non autorizzato' },
        { status: 403 }
      ),
    });

    const res = await POST(
      makeReq({ origin: 'Via Roma 1', destination: 'Via Milano 2' })
    );
    expect(res.status).toBe(403);
  });

  it('rifiuta JSON non valido, array, indirizzi troppo brevi o maxKm non valido (400)', async () => {
    expect((await POST(makeReq('{bad'))).status).toBe(400);
    expect((await POST(makeReq(['a', 'b']))).status).toBe(400);
    expect(
      (await POST(makeReq({ origin: 'A', destination: 'Via Roma 10' }))).status
    ).toBe(400);
    expect(
      (
        await POST(
          makeReq({
            origin: 'Via Roma 1',
            destination: 'Via Milano 2',
            maxKm: 0,
          })
        )
      ).status
    ).toBe(400);
  });

  it('calcola la distanza tramite geocoding e verifica withinMaxDistance', async () => {
    mocks.fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [{ lat: '40.0445', lon: '18.0842' }],
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [{ lat: '40.0600', lon: '18.1000' }],
      });

    const res = await POST(
      makeReq({
        origin: 'Via Roma 10, Taviano',
        destination: 'Corso Garibaldi 25, Gallipoli',
        maxKm: 10,
      })
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(typeof data.distance).toBe('number');
    expect(data.distance).toBeGreaterThan(0);
    expect(typeof data.withinMaxDistance).toBe('boolean');
  });

  it('usa il fallback 3.0 km se Nominatim va in errore o non trova coordinate', async () => {
    mocks.fetchMock.mockRejectedValueOnce(new Error('Network timeout'));

    const res = await POST(
      makeReq({
        origin: 'Via Test 1',
        destination: 'Via Inesistente 999',
        maxKm: 5,
      })
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      distance: 3,
      withinMaxDistance: true,
    });
  });

  it('blocca con 429 se si superano le richieste per minuto dallo stesso IP', async () => {
    mocks.fetchMock.mockResolvedValue({
      ok: true,
      json: async () => [{ lat: '40.0445', lon: '18.0842' }],
    });

    for (let i = 0; i < 30; i++) {
      const r = await POST(
        makeReq(
          { origin: 'Via Roma 1', destination: `Via ${i} 2` },
          '10.20.30.40'
        )
      );
      expect(r.status).toBe(200);
    }

    const blocked = await POST(
      makeReq(
        { origin: 'Via Roma 1', destination: 'Via Extra 2' },
        '10.20.30.40'
      )
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBeTruthy();
  });
});