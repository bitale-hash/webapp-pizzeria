//tests/api/stats-top-products.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    findManyOrderItems: vi.fn(),
    findManyProducts: vi.fn(),
    requireApiRole: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    orderItem: {
      findMany: mocks.findManyOrderItems,
    },
    product: {
      findMany: mocks.findManyProducts,
    },
  },
}));

vi.mock('../../src/lib/auth', () => ({
  requireApiRole: mocks.requireApiRole,
}));

import { GET } from '../../src/app/api/stats/top-products/route';

describe('API /api/stats/top-products', () => {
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
      (await GET(new Request('http://localhost/api/stats/top-products'))).status
    ).toBe(403);

    expect(
      (
        await GET(
          new Request('http://localhost/api/stats/top-products?period=bad')
        )
      ).status
    ).toBe(400);
  });

  it('restituisce i top 5 prodotti ordinati per quantità venduta con Cache-Control: no-store', async () => {
    mocks.findManyOrderItems.mockResolvedValueOnce([
      { productId: 1, quantity: 3, unitPrice: '8.00' },
      { productId: 1, quantity: 2, unitPrice: '8.00' },
      { productId: 2, quantity: 10, unitPrice: '6.50' },
      { productId: 3, quantity: 1, unitPrice: '12.00' },
      { productId: 4, quantity: 4, unitPrice: '9.00' },
      { productId: 5, quantity: 6, unitPrice: '7.00' },
      { productId: 6, quantity: 8, unitPrice: '10.00' },
    ]);
    mocks.findManyProducts.mockResolvedValueOnce([
      { id: 2, name: 'Margherita' },
      { id: 6, name: 'Diavola' },
      { id: 5, name: 'Capricciosa' },
      { id: 1, name: 'Marinara' },
    ]);

    const res = await GET(
      new Request('http://localhost/api/stats/top-products?period=1month')
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      products: [
        { id: 2, name: 'Margherita', totalSold: 10, totalRevenue: 65 },
        { id: 6, name: 'Diavola', totalSold: 8, totalRevenue: 80 },
        { id: 5, name: 'Capricciosa', totalSold: 6, totalRevenue: 42 },
        { id: 1, name: 'Marinara', totalSold: 5, totalRevenue: 40 },
        { id: 4, name: 'Prodotto #4', totalSold: 4, totalRevenue: 36 },
      ],
    });
  });

  it('gestisce errori del database con 500 e Cache-Control: no-store', async () => {
    mocks.findManyOrderItems.mockRejectedValueOnce(new Error('DB error'));

    const res = await GET(
      new Request('http://localhost/api/stats/top-products')
    );
    expect(res.status).toBe(500);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });
});