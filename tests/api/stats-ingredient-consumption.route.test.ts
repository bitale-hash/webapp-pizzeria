//tests/api/stats-ingredient-consumption.route.test.ts

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    queryRaw: vi.fn(),
    requireApiRole: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    $queryRaw: mocks.queryRaw,
  },
}));

vi.mock('../../src/lib/auth', () => ({
  requireApiRole: mocks.requireApiRole,
}));

import { GET } from '../../src/app/api/stats/ingredient-consumption/route';

describe('API /api/stats/ingredient-consumption', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocca ruoli non autorizzati e rifiuta periodo non valido (400)', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });

    expect(
      (
        await GET(
          new Request('http://localhost/api/stats/ingredient-consumption')
        )
      ).status
    ).toBe(403);

    expect(
      (
        await GET(
          new Request(
            'http://localhost/api/stats/ingredient-consumption?period=invalid'
          )
        )
      ).status
    ).toBe(400);
  });

  it('restituisce i consumi normalizzati con Cache-Control: no-store', async () => {
    mocks.queryRaw.mockResolvedValueOnce([
      {
        ingredient_id: '4',
        ingredient_name: 'Mozzarella Fior di Latte',
        totale_grammi_consumati: '1850',
        price_per_kg: '9.5',
      },
    ]);

    const res = await GET(
      new Request(
        'http://localhost/api/stats/ingredient-consumption?period=6months'
      )
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      consumptions: [
        {
          ingredient_id: 4,
          ingredient_name: 'Mozzarella Fior di Latte',
          totale_grammi_consumati: 1850,
          price_per_kg: 9.5,
        },
      ],
    });
  });

  it('gestisce errori del database con 500 e Cache-Control: no-store', async () => {
    mocks.queryRaw.mockRejectedValueOnce(new Error('Query failed'));

    const res = await GET(
      new Request('http://localhost/api/stats/ingredient-consumption')
    );
    expect(res.status).toBe(500);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });
});