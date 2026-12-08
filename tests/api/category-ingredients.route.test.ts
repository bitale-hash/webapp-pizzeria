//tests/api/category-ingredients.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    categoryFindMany: vi.fn(),
    ingredientFindMany: vi.fn(),
    catIngFindMany: vi.fn(),
    catIngUpsert: vi.fn(),
    transaction: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    category: {
      findMany: mocks.categoryFindMany,
    },
    ingredient: {
      findMany: mocks.ingredientFindMany,
    },
    categoryIngredient: {
      findMany: mocks.catIngFindMany,
      upsert: mocks.catIngUpsert,
    },
    $transaction: mocks.transaction,
  },
}));

vi.mock('../../src/lib/auth', () => ({
  requireApiRole: mocks.requireApiRole,
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

import { GET, PUT } from '../../src/app/api/category-ingredients/route';

function makePutReq(body?: unknown) {
  return new Request('http://localhost:3000/api/category-ingredients', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body:
      body !== undefined
        ? typeof body === 'string'
          ? body
          : JSON.stringify(body)
        : undefined,
  });
}

describe('API /api/category-ingredients', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.catIngUpsert.mockImplementation((args) => args);
    mocks.transaction.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GET restituisce categorie con hasIngredients=true, ingredienti e grammature', async () => {
    const categories = [{ id: 1, name: 'Pizze', hasIngredients: true, position: 0 }];
    const ingredients = [{ id: 10, name: 'Mozzarella' }];
    const categoryIngredients = [{ categoryId: 1, ingredientId: 10, quantity: 120 }];

    mocks.categoryFindMany.mockResolvedValueOnce(categories);
    mocks.ingredientFindMany.mockResolvedValueOnce(ingredients);
    mocks.catIngFindMany.mockResolvedValueOnce(categoryIngredients);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      categories,
      ingredients,
      categoryIngredients,
    });
    expect(mocks.categoryFindMany).toHaveBeenCalledWith({
      where: { hasIngredients: true },
      orderBy: { position: 'asc' },
    });
  });

  it('GET gestisce errori DB con 500', async () => {
    mocks.categoryFindMany.mockRejectedValueOnce(new Error('DB error'));
    const res = await GET();
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      success: false,
      error: 'Errore recupero grammature',
    });
  });

  it('PUT blocca non admin e rifiuta JSON non valido, array, duplicati, quantità negative o booleani (400)', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });

    const forbidden = await PUT(
      makePutReq({ items: [{ categoryId: 1, ingredientId: 2, quantity: 100 }] })
    );
    expect(forbidden.status).toBe(403);

    expect((await PUT(makePutReq('{bad'))).status).toBe(400);
    expect((await PUT(makePutReq([{ categoryId: 1, ingredientId: 2, quantity: 100 }]))).status).toBe(400);
    expect((await PUT(makePutReq({ items: [] }))).status).toBe(400);
    expect(
      (
        await PUT(
          makePutReq({
            items: [
              { categoryId: 1, ingredientId: 2, quantity: 100 },
              { categoryId: 1, ingredientId: 2, quantity: 150 },
            ],
          })
        )
      ).status
    ).toBe(400);
    expect(
      (
        await PUT(
          makePutReq({
            items: [{ categoryId: 1, ingredientId: 2, quantity: -10 }],
          })
        )
      ).status
    ).toBe(400);
    expect(
      (
        await PUT(
          makePutReq({
            items: [{ categoryId: true, ingredientId: 2, quantity: 100 }],
          })
        )
      ).status
    ).toBe(400);
  });

  it('PUT salva in blocco tramite $transaction, revalida i path e gestisce P2003 (400)', async () => {
    const res = await PUT(
      makePutReq({
        items: [
          { categoryId: 1, ingredientId: 10, quantity: 120 },
          { categoryId: 1, ingredientId: 11, quantity: 0 },
        ],
      })
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      message: 'Grammature aggiornate con successo',
    });
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/category-ingredients');

    mocks.transaction.mockRejectedValueOnce({ code: 'P2003' });
    const fkErr = await PUT(
      makePutReq({
        items: [{ categoryId: 999, ingredientId: 10, quantity: 50 }],
      })
    );
    expect(fkErr.status).toBe(400);
    expect(await fkErr.json()).toEqual({
      success: false,
      error: 'Categoria o ingrediente non valido',
    });
  });
});