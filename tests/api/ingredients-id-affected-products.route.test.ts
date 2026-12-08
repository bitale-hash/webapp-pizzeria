//tests/api/ingredients-id-affected-products.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    findMany: vi.fn(),
    requireApiRole: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    productIngredient: {
      findMany: mocks.findMany,
    },
  },
}));

vi.mock('../../src/lib/auth', () => ({
  requireApiRole: mocks.requireApiRole,
}));

import { GET } from '../../src/app/api/ingredients/[id]/affected-products/route';

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe('API /api/ingredients/[id]/affected-products', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocca utenti non autorizzati', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });

    const res = await GET(
      new Request('http://localhost:3000/api/ingredients/1/affected-products'),
      makeParams('1')
    );
    expect(res.status).toBe(403);
  });

  it('rifiuta ID ingrediente non valido con 400 e products: []', async () => {
    for (const badId of ['0', '-5', '12abc', '1.5', '']) {
      const res = await GET(
        new Request(
          `http://localhost:3000/api/ingredients/${badId}/affected-products`
        ),
        makeParams(badId)
      );
      expect(res.status).toBe(400);
      expect(res.headers.get('Cache-Control')).toBe('no-store');
      expect(await res.json()).toEqual({
        success: false,
        products: [],
        error: 'ID ingrediente non valido',
      });
    }
  });

  it('restituisce i nomi prodotto univoci e ordinati per l’ingrediente', async () => {
    mocks.findMany.mockResolvedValueOnce([
      { product: { name: 'Margherita' } },
      { product: { name: 'Capricciosa' } },
      { product: { name: 'Margherita' } },
      { product: { name: '  ' } },
      { product: null },
    ]);

    const res = await GET(
      new Request('http://localhost:3000/api/ingredients/7/affected-products'),
      makeParams('7')
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      products: ['Capricciosa', 'Margherita'],
    });
    expect(mocks.findMany).toHaveBeenCalledWith({
      where: { ingredientId: 7 },
      include: {
        product: {
          select: { name: true },
        },
      },
    });
  });

  it('gestisce errori del database con 500 e products: []', async () => {
    mocks.findMany.mockRejectedValueOnce(new Error('DB error'));

    const res = await GET(
      new Request('http://localhost:3000/api/ingredients/7/affected-products'),
      makeParams('7')
    );

    expect(res.status).toBe(500);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: false,
      products: [],
      error: 'Errore recupero prodotti collegati',
    });
  });
});