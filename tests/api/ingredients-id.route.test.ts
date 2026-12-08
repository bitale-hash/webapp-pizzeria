//tests/api/ingredients-id.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    updateIngredient: vi.fn(),
    findManyProductIngredients: vi.fn(),
    deleteManyProductIngredients: vi.fn(),
    deleteManyProducts: vi.fn(),
    deleteIngredient: vi.fn(),
    transaction: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    ingredient: {
      update: mocks.updateIngredient,
      delete: mocks.deleteIngredient,
    },
    productIngredient: {
      findMany: mocks.findManyProductIngredients,
      deleteMany: mocks.deleteManyProductIngredients,
    },
    product: {
      deleteMany: mocks.deleteManyProducts,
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

import { PUT, DELETE } from '../../src/app/api/ingredients/[id]/route';

function makePutReq(body?: unknown) {
  return new Request('http://localhost:3000/api/ingredients/1', {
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

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe('API /api/ingredients/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.transaction.mockImplementation(async (cb) =>
      cb({
        productIngredient: {
          findMany: mocks.findManyProductIngredients,
          deleteMany: mocks.deleteManyProductIngredients,
        },
        product: {
          deleteMany: mocks.deleteManyProducts,
        },
        ingredient: {
          delete: mocks.deleteIngredient,
        },
      })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocca utenti non autorizzati su PUT e DELETE', async () => {
    mocks.requireApiRole.mockResolvedValue({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });

    expect((await PUT(makePutReq({ inStock: false }), makeParams('1'))).status).toBe(
      403
    );
    expect(
      (
        await DELETE(
          new Request('http://localhost:3000/api/ingredients/1', {
            method: 'DELETE',
          }),
          makeParams('1')
        )
      ).status
    ).toBe(403);
  });

  it('PUT rifiuta ID non valido, array, body vuoto o booleani su pricePerKg (400)', async () => {
    expect(
      (await PUT(makePutReq({ inStock: true }), makeParams('abc'))).status
    ).toBe(400);
    expect((await PUT(makePutReq('{bad'), makeParams('1'))).status).toBe(400);
    expect((await PUT(makePutReq(['inStock']), makeParams('1'))).status).toBe(
      400
    );
    expect((await PUT(makePutReq({}), makeParams('1'))).status).toBe(400);
    expect(
      (await PUT(makePutReq({ pricePerKg: true }), makeParams('1'))).status
    ).toBe(400);
  });

  it('PUT aggiorna inStock e pricePerKg e revalida i path', async () => {
    const updated = { id: 1, name: 'Mozzarella', inStock: false, pricePerKg: 9.5 };
    mocks.updateIngredient.mockResolvedValueOnce(updated);

    const res = await PUT(
      makePutReq({ inStock: false, pricePerKg: '9.5' }),
      makeParams('1')
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ success: true, ingredient: updated });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/ingredients');
  });

  it('DELETE elimina associazioni, prodotti collegati e ingrediente in transazione, gestendo P2025 e P2003', async () => {
    mocks.findManyProductIngredients.mockResolvedValueOnce([
      { productId: 10 },
      { productId: 20 },
      { productId: 10 },
    ]);
    mocks.deleteManyProductIngredients.mockResolvedValueOnce({ count: 3 });
    mocks.deleteManyProducts.mockResolvedValueOnce({ count: 2 });
    mocks.deleteIngredient.mockResolvedValueOnce({ id: 1 });

    const res = await DELETE(
      new Request('http://localhost:3000/api/ingredients/1', {
        method: 'DELETE',
      }),
      makeParams('1')
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(mocks.deleteManyProducts).toHaveBeenCalledWith({
      where: { id: { in: [10, 20] } },
    });
    expect(mocks.deleteIngredient).toHaveBeenCalledWith({ where: { id: 1 } });

    mocks.transaction.mockRejectedValueOnce({ code: 'P2025' });
    expect(
      (
        await DELETE(
          new Request('http://localhost:3000/api/ingredients/99', {
            method: 'DELETE',
          }),
          makeParams('99')
        )
      ).status
    ).toBe(404);

    mocks.transaction.mockRejectedValueOnce({ code: 'P2003' });
    expect(
      (
        await DELETE(
          new Request('http://localhost:3000/api/ingredients/1', {
            method: 'DELETE',
          }),
          makeParams('1')
        )
      ).status
    ).toBe(409);
  });
});