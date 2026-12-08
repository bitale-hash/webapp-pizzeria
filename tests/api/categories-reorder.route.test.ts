//tests/api/categories-reorder.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    update: vi.fn(),
    transaction: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    category: {
      update: mocks.update,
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

import { PUT } from '../../src/app/api/categories/reorder/route';

function makeReq(body?: unknown) {
  return new Request('http://localhost:3000/api/categories/reorder', {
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

describe('API /api/categories/reorder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.update.mockImplementation((args) => args);
    mocks.transaction.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocca utenti non admin', async () => {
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
      (await PUT(makeReq({ items: [{ id: true, position: false }] }))).status
    ).toBe(400);
  });

  it('aggiorna le posizioni in transazione e revalida i path', async () => {
    const res = await PUT(
      makeReq({
        items: [
          { id: 1, position: 2 },
          { id: 3, position: 0 },
        ],
      })
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      message: 'Ordinamento categorie aggiornato',
    });
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/menu');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/categories');
  });

  it('gestisce P2025 (404) e errori generici (500)', async () => {
    mocks.transaction.mockRejectedValueOnce({ code: 'P2025' });
    const notFoundRes = await PUT(
      makeReq({ items: [{ id: 999, position: 0 }] })
    );
    expect(notFoundRes.status).toBe(404);
    expect(await notFoundRes.json()).toEqual({
      success: false,
      error: 'Una o più categorie non esistono',
    });

    mocks.transaction.mockRejectedValueOnce(new Error('DB deadlock'));
    const errRes = await PUT(
      makeReq({ items: [{ id: 1, position: 0 }] })
    );
    expect(errRes.status).toBe(500);
    expect(await errRes.json()).toEqual({
      success: false,
      error: 'Errore interno',
    });
  });
});