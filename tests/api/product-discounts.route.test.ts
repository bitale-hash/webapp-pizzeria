//tests/api/product-discounts.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    findManyDiscounts: vi.fn(),
    createDiscount: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    productDiscount: {
      findMany: mocks.findManyDiscounts,
      create: mocks.createDiscount,
    },
  },
}));

vi.mock('../../src/lib/auth', () => ({
  requireApiRole: mocks.requireApiRole,
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

import { GET, POST } from '../../src/app/api/product-discounts/route';

function makePostReq(body?: unknown) {
  return new Request('http://localhost:3000/api/product-discounts', {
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

describe('API /api/product-discounts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GET restituisce gli sconti serializzati con Cache-Control: no-store e gestisce 500', async () => {
    mocks.findManyDiscounts.mockResolvedValueOnce([
      {
        id: 1,
        name: 'Sconto Pizza',
        discountPercent: 15,
        targetType: 'CATEGORY',
        targetIds: [2, 2],
        daysOfWeek: [5, 6],
        validTo: new Date('2026-12-31T23:59:59.000Z'),
        bannerText: 'Venerdì e Sabato -15%',
        isActive: true,
      },
    ]);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      data: [
        {
          id: '1',
          name: 'Sconto Pizza',
          discountPercent: 15,
          targetType: 'CATEGORY',
          targetIds: ['2', '2'],
          daysOfWeek: [5, 6],
          validTo: '2026-12-31',
          bannerText: 'Venerdì e Sabato -15%',
          isActive: true,
        },
      ],
    });

    mocks.findManyDiscounts.mockRejectedValueOnce(new Error('DB error'));
    expect((await GET()).status).toBe(500);
  });

  it('POST blocca non admin e rifiuta array, percentuali fuori range, booleani o CATEGORY senza targetIds (400)', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });
    expect(
      (
        await POST(
          makePostReq({
            name: 'Promo',
            discountPercent: 10,
            targetType: 'ALL',
          })
        )
      ).status
    ).toBe(403);

    expect((await POST(makePostReq(['bad']))).status).toBe(400);
    expect(
      (
        await POST(
          makePostReq({
            name: 'Promo',
            discountPercent: 95,
            targetType: 'ALL',
          })
        )
      ).status
    ).toBe(400);
    expect(
      (
        await POST(
          makePostReq({
            name: 'Promo',
            discountPercent: true,
            targetType: 'ALL',
          })
        )
      ).status
    ).toBe(400);
    expect(
      (
        await POST(
          makePostReq({
            name: 'Promo Cat',
            discountPercent: 10,
            targetType: 'CATEGORY',
            targetIds: [],
          })
        )
      ).status
    ).toBe(400);
  });

  it('POST crea uno sconto normalizzato, revalida i path e gestisce P2002 (409)', async () => {
    mocks.createDiscount.mockResolvedValueOnce({
      id: 7,
      name: 'Happy Hour Pub',
      discountPercent: 20,
      targetType: 'PRODUCT',
      targetIds: ['10', '12'],
      daysOfWeek: [1, 2],
      validTo: new Date('2026-12-20T00:00:00.000Z'),
      bannerText: '-20% selezionati',
      isActive: true,
    });

    const res = await POST(
      makePostReq({
        name: 'Happy Hour Pub',
        discountPercent: '19.6',
        targetType: 'PRODUCT',
        targetIds: ['10', '12', '10'],
        daysOfWeek: [1, 2, 1],
        validTo: '2026-12-20',
        bannerText: '-20% selezionati',
        isActive: true,
      })
    );

    expect(res.status).toBe(201);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(mocks.createDiscount).toHaveBeenCalledWith({
      data: {
        name: 'Happy Hour Pub',
        discountPercent: 20,
        targetType: 'PRODUCT',
        targetIds: ['10', '12'],
        daysOfWeek: [1, 2],
        validTo: new Date('2026-12-20'),
        bannerText: '-20% selezionati',
        isActive: true,
      },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/product-discounts');

    mocks.createDiscount.mockRejectedValueOnce({ code: 'P2002' });
    expect(
      (
        await POST(
          makePostReq({
            name: 'Happy Hour Pub',
            discountPercent: 20,
            targetType: 'ALL',
          })
        )
      ).status
    ).toBe(409);
  });
});