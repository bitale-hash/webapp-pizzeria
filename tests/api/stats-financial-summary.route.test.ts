//tests/api/stats-financial-summary.route.test
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    findManyOrders: vi.fn(),
    queryRaw: vi.fn(),
    requireApiRole: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    order: {
      findMany: mocks.findManyOrders,
    },
    $queryRaw: mocks.queryRaw,
  },
}));

vi.mock('../../src/lib/auth', () => ({
  requireApiRole: mocks.requireApiRole,
}));

import { GET } from '../../src/app/api/stats/financial-summary/route';

describe('API /api/stats/financial-summary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocca non admin e rifiuta periodo non valido (400)', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });

    expect(
      (await GET(new Request('http://localhost/api/stats/financial-summary')))
        .status
    ).toBe(403);

    expect(
      (
        await GET(
          new Request(
            'http://localhost/api/stats/financial-summary?period=2years'
          )
        )
      ).status
    ).toBe(400);
  });

  it('calcola ricavi, costi stimati e margine netto con Cache-Control: no-store', async () => {
    mocks.findManyOrders.mockResolvedValueOnce([
      { totalPrice: '25.00' },
      { totalPrice: '15.50' },
    ]);
    mocks.queryRaw.mockResolvedValueOnce([
      {
        ingredient_id: 1,
        totale_grammi_consumati: '500',
        price_per_kg: '12',
      },
      {
        ingredient_id: 2,
        totale_grammi_consumati: 250,
        price_per_kg: 8,
      },
    ]);

    const res = await GET(
      new Request(
        'http://localhost/api/stats/financial-summary?period=3months'
      )
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      summary: {
        totalRevenue: 40.5,
        totalEstimatedCost: 8,
        netProfit: 32.5,
        totalOrders: 2,
      },
    });
  });

  it('gestisce errori del database con 500 e Cache-Control: no-store', async () => {
    mocks.findManyOrders.mockRejectedValueOnce(new Error('DB error'));

    const res = await GET(
      new Request('http://localhost/api/stats/financial-summary')
    );
    expect(res.status).toBe(500);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });
});