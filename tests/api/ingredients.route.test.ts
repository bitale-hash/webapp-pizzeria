//tests/api/ingredients.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    findMany: vi.fn(),
    create: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    ingredient: {
      findMany: mocks.findMany,
      create: mocks.create,
    },
  },
}));

vi.mock('../../src/lib/auth', () => ({
  requireApiRole: mocks.requireApiRole,
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

import { GET, POST } from '../../src/app/api/ingredients/route';

function makePostReq(body?: unknown) {
  return new Request('http://localhost:3000/api/ingredients', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body:
      body !== undefined
        ? typeof body === 'string'
          ? body
          : JSON.stringify(body)
        : undefined,
  });
}

describe('API /api/ingredients', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GET restituisce gli ingredienti formattati e gestisce 500', async () => {
    mocks.findMany.mockResolvedValueOnce([
      {
        id: 1,
        name: 'Fior di Latte',
        price: '1.50',
        price_per_kg: '12.00',
        in_stock: true,
        is_special: false,
      },
    ]);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      data: [
        {
          id: 1,
          name: 'Fior di Latte',
          price: 1.5,
          pricePerKg: 12,
          inStock: true,
          isSpecial: false,
        },
      ],
    });

    mocks.findMany.mockRejectedValueOnce(new Error('DB error'));
    const errRes = await GET();
    expect(errRes.status).toBe(500);
    expect(await errRes.json()).toEqual({
      success: false,
      data: [],
      error: 'Errore recupero ingredienti',
    });
  });

  it('POST blocca non admin e rifiuta JSON non valido, array, nome vuoto o booleani (400)', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });
    expect(
      (await POST(makePostReq({ name: 'Bufala', price: 2 }))).status
    ).toBe(403);

    expect((await POST(makePostReq('{bad'))).status).toBe(400);
    expect((await POST(makePostReq(['Bufala', 2]))).status).toBe(400);
    expect((await POST(makePostReq({ name: '  ', price: 2 }))).status).toBe(
      400
    );
    expect(
      (await POST(makePostReq({ name: 'Bufala', price: true }))).status
    ).toBe(400);
  });

  it('POST crea un ingrediente con price_per_kg retrocompatibile, revalida i path e gestisce P2002 (409)', async () => {
    mocks.create.mockResolvedValueOnce({
      id: 4,
      name: 'Tartufo Nero',
      price: 3.5,
      pricePerKg: 85,
      inStock: true,
      isSpecial: true,
    });

    const res = await POST(
      makePostReq({
        name: '  Tartufo Nero  ',
        price: '3.5',
        price_per_kg: '85',
        isSpecial: true,
      })
    );

    expect(res.status).toBe(201);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      data: {
        id: 4,
        name: 'Tartufo Nero',
        price: 3.5,
        pricePerKg: 85,
        inStock: true,
        isSpecial: true,
      },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/ingredients');

    mocks.create.mockRejectedValueOnce({ code: 'P2002' });
    expect(
      (await POST(makePostReq({ name: 'Tartufo Nero', price: 3.5 }))).status
    ).toBe(409);
  });
});