//tests/api/orders.route.test
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    findManyOrders: vi.fn(),
    createOrder: vi.fn(),
    findUniqueException: vi.fn(),
    findUniqueSetting: vi.fn(),
    findUniqueProduct: vi.fn(),
    findFirstCoupon: vi.fn(),
    updateCoupon: vi.fn(),
    updateManyUsers: vi.fn(),
    transaction: vi.fn(),
    getSessionUserId: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    order: {
      findMany: mocks.findManyOrders,
      create: mocks.createOrder,
    },
    calendar_exception: {
      findUnique: mocks.findUniqueException,
    },
    setting: {
      findUnique: mocks.findUniqueSetting,
    },
    product: {
      findUnique: mocks.findUniqueProduct,
    },
    userCoupon: {
      findFirst: mocks.findFirstCoupon,
      update: mocks.updateCoupon,
    },
    user: {
      updateMany: mocks.updateManyUsers,
    },
    $transaction: mocks.transaction,
  },
}));

vi.mock('../../src/lib/auth', () => ({
  getSessionUserId: mocks.getSessionUserId,
  requireApiRole: mocks.requireApiRole,
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

import { GET, POST } from '../../src/app/api/orders/route';

function makePostReq(body?: unknown) {
  return new Request('http://localhost:3000/api/orders', {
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

describe('API /api/orders', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.getSessionUserId.mockResolvedValue(null);
    mocks.findUniqueException.mockResolvedValue(null);
    mocks.findUniqueSetting.mockImplementation(
      async ({ where }: { where: { key: string } }) => {
        if (where.key.startsWith('schedule_')) {
          return {
            key: where.key,
            value: JSON.stringify({
              isClosed: false,
              hasLunch: true,
              lunchOpen: '11:00',
              lunchClose: '15:00',
              hasDinner: true,
              dinnerOpen: '18:00',
              dinnerClose: '23:59',
            }),
          };
        }
        return null;
      }
    );
    mocks.findUniqueProduct.mockResolvedValue({ categoryId: 2, price: 8 });
    mocks.transaction.mockImplementation(async (cb) =>
      cb({
        order: { create: mocks.createOrder },
        userCoupon: {
          findFirst: mocks.findFirstCoupon,
          update: mocks.updateCoupon,
        },
        user: { updateMany: mocks.updateManyUsers },
      })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GET blocca non autorizzati e restituisce ordini formattati con Cache-Control: no-store', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Non autenticato' },
        { status: 401 }
      ),
    });
    expect((await GET()).status).toBe(401);

    mocks.findManyOrders.mockResolvedValueOnce([
      {
        id: 'ord-10',
        customerName: 'Mario Rossi',
        totalPrice: '16.00',
        discountApplied: '0',
        status: 'pending',
        pickupTime: '20:30',
        createdAt: new Date('2026-12-04T19:30:00.000Z'),
        items: [
          {
            id: 1,
            productId: 5,
            categoryId: 2,
            quantity: 2,
            quantityPaid: 2,
            unitPrice: 8,
            selectedExtras: 'Bufala, ⚠️',
            selectedExtrasIds: '10, 12',
            notes: 'Ben cotta',
            product: {
              name: 'Margherita',
              categoryId: 2,
              category: { departmentId: 1 },
            },
          },
        ],
      },
    ]);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.orders[0].totalPrice).toBe(16);
    expect(json.orders[0].items[0].formatted).toBe(
      '2x Margherita (Extra: Bufala,) [Note: Ben cotta]'
    );
  });

  it('POST blocca quando il locale è chiuso o rifiuta body/array non validi (400)', async () => {
    mocks.findUniqueException.mockResolvedValueOnce({ isClosed: true });
    const closedRes = await POST(
      makePostReq({
        id: 'ord-1',
        customerName: 'Luca',
        pickupTime: '20:00',
        items: [{ productId: 1, quantity: 1 }],
      })
    );
    expect(closedRes.status).toBe(400);

    expect((await POST(makePostReq(['bad']))).status).toBe(400);
    expect(
      (
        await POST(
          makePostReq({
            id: '../bad',
            customerName: 'Luca',
            pickupTime: '20:00',
            items: [{ productId: 1, quantity: 1 }],
          })
        )
      ).status
    ).toBe(400);
  });

  it('POST crea ordine con prezzo da DB e applica coupon valido in transazione', async () => {
    mocks.getSessionUserId.mockResolvedValueOnce('user-99');
    mocks.findFirstCoupon.mockResolvedValueOnce({
      id: 'coup-1',
      code: 'PIZZA5',
      userId: 'user-99',
      usedAt: null,
      expiresAt: new Date(Date.now() + 86400000),
      minOrderAmount: 5,
      discountAmount: 5,
    });
    mocks.createOrder.mockResolvedValueOnce({
      id: 'ord-200',
      totalPrice: 11,
      discountApplied: 5,
    });

    const res = await POST(
      makePostReq({
        id: 'ord-200',
        customerName: 'Giulia',
        pickupTime: '20:30',
        couponCode: 'pizza5',
        items: [{ productId: 5, quantity: 2 }],
      })
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      order: { id: 'ord-200', totalPrice: 11, discountApplied: 5 },
    });
    expect(mocks.updateCoupon).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'coup-1' },
        data: expect.objectContaining({
          usedAt: expect.any(Date),
          usedOrderId: 'ord-200',
        }),
      })
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/cucina');
  });
});