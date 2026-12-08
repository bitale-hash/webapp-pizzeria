//tests/api/menu.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    findManyCategories: vi.fn(),
    requireApiRole: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    category: {
      findMany: mocks.findManyCategories,
    },
  },
}));

vi.mock('../../src/lib/auth', () => ({
  requireApiRole: mocks.requireApiRole,
}));

import { GET } from '../../src/app/api/menu/route';

describe('API /api/menu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocca utenti non autorizzati (401/403)', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Non autenticato' },
        { status: 401 }
      ),
    });

    const res = await GET();
    expect(res.status).toBe(401);
    expect(mocks.findManyCategories).not.toHaveBeenCalled();
  });

  it('verifica i ruoli ammessi e restituisce categorie, prodotti e ingredienti', async () => {
    const sampleMenu = [
      {
        id: 1,
        name: 'Pizze Classiche',
        products: [
          {
            id: 10,
            name: 'Margherita',
            ingredients: [
              {
                productId: 10,
                ingredientId: 100,
                ingredient: { id: 100, name: 'Fior di Latte', inStock: true },
              },
            ],
          },
        ],
      },
    ];
    mocks.findManyCategories.mockResolvedValueOnce(sampleMenu);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ success: true, data: sampleMenu });
    expect(mocks.requireApiRole).toHaveBeenCalledWith([
      'cliente',
      'cameriere',
      'gestore',
      'admin',
    ]);
    expect(mocks.findManyCategories).toHaveBeenCalledWith({
      orderBy: { id: 'asc' },
      include: {
        products: {
          orderBy: { id: 'asc' },
          include: {
            ingredients: {
              include: {
                ingredient: true,
              },
            },
          },
        },
      },
    });
  });

  it('gestisce errori del database con 500', async () => {
    mocks.findManyCategories.mockRejectedValueOnce(new Error('DB connection error'));

    const res = await GET();
    expect(res.status).toBe(500);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: false,
      error: 'Errore nel caricamento del menù',
    });
  });
});