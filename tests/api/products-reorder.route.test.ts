//tests/api/products-reorder.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    updateProduct: vi.fn(),
    transaction: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    product: {
      update: mocks.updateProduct,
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

import { PUT } from '../../src/app/api/products/reorder/route';

function makeReq(body?: unknown) {
  return new Request('http://localhost:3000/api/products/reorder', {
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

describe('API /api/products/reorder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.transaction.mockImplementation(async (ops: Promise<unknown>[]) =>
      Promise.all(ops)
    );
    mocks.updateProduct.mockResolvedValue({});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocca non admin', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });

    const res = await PUT(
      makeReq({ items: [{ id: 1, position: 0 }] })
    );
    expect(res.status).toBe(403);
  });

  it('rifiuta JSON non valido, array, items vuoto, duplicati o booleani (400)', async () => {
    expect((await PUT(makeReq('{bad'))).status).toBe(400);
    expect((await PUT(makeReq([{ id: 1, position: 0 }]))).status).toBe(400);
    expect((await PUT(makeReq({ items: [] }))).status).toBe(400);
    expect(
      (
        await PUT(
          makeReq({
            items: [
              { id: 1, position: 0 },
              { id: 1, position: 1 },
            ],
          })
        )
      ).status
    ).toBe(400);
    expect(
      (
        await PUT(
          makeReq({ items: [{ id: 1, position: true }] })
        )
      ).status
    ).toBe(400);
  });

  it('aggiorna le posizioni in transazione, revalida i path e gestisce P2025 (404)', async () => {
    const res = await PUT(
      makeReq({
        items: [
          { id: '10', position: '0' },
          { id: 20, position: 1 },
        ],
      })
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      message: 'Ordinamento prodotti aggiornato con successo',
    });
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.updateProduct).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { position: 0 },
    });
    expect(mocks.updateProduct).toHaveBeenCalledWith({
      where: { id: 20 },
      data: { position: 1 },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/menu');

    mocks.transaction.mockRejectedValueOnce({ code: 'P2025' });
    expect(
      (await PUT(makeReq({ items: [{ id: 999, position: 0 }] }))).status
    ).toBe(404);
  });
});