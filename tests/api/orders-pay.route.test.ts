//tests/api/orders-pay.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    findUniqueOrder: vi.fn(),
    findFirstOrderItem: vi.fn(),
    updateOrderItem: vi.fn(),
    findUniqueUser: vi.fn(),
    findUniqueSetting: vi.fn(),
    updateUser: vi.fn(),
    updateOrder: vi.fn(),
    transaction: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    order: {
      findUnique: mocks.findUniqueOrder,
      update: mocks.updateOrder,
    },
    orderItem: {
      findFirst: mocks.findFirstOrderItem,
      update: mocks.updateOrderItem,
    },
    user: {
      findUnique: mocks.findUniqueUser,
      update: mocks.updateUser,
    },
    setting: {
      findUnique: mocks.findUniqueSetting,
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

import { PATCH } from '../../src/app/api/orders/pay/route';

function makeReq(body?: unknown) {
  return new Request('http://localhost:3000/api/orders/pay', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body:
      body !== undefined
        ? typeof body === 'string'
          ? body
          : JSON.stringify(body)
        : undefined,
  });
}

describe('API /api/orders/pay', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.transaction.mockImplementation(async (cb) =>
      cb({
        order: {
          findUnique: mocks.findUniqueOrder,
          update: mocks.updateOrder,
        },
        orderItem: {
          findFirst: mocks.findFirstOrderItem,
          update: mocks.updateOrderItem,
        },
        user: {
          findUnique: mocks.findUniqueUser,
          update: mocks.updateUser,
        },
        setting: {
          findUnique: mocks.findUniqueSetting,
        },
      })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocca utenti non gestore/admin', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });

    const res = await PATCH(
      makeReq({ orderId: 'ord-1', itemsToPay: [{ orderItemId: 1, quantityToPay: 1 }] })
    );
    expect(res.status).toBe(403);
  });

  it('rifiuta JSON non valido, array, itemsToPay vuoto o booleani (400)', async () => {
    expect((await PATCH(makeReq('{bad'))).status).toBe(400);
    expect((await PATCH(makeReq([{ orderId: 'ord-1' }]))).status).toBe(400);
    expect((await PATCH(makeReq({ orderId: 'ord-1', itemsToPay: [] }))).status).toBe(
      400
    );
    expect(
      (
        await PATCH(
          makeReq({
            orderId: 'ord-1',
            itemsToPay: [{ orderItemId: true, quantityToPay: 1 }],
          })
        )
      ).status
    ).toBe(400);
  });

  it('registra pagamento parziale senza completare l’ordine e revalida i path', async () => {
    mocks.findUniqueOrder
      .mockResolvedValueOnce({ id: 'ord-1' })
      .mockResolvedValueOnce({
        id: 'ord-1',
        userId: 'usr-1',
        totalPrice: 40,
        pointsAwarded: false,
        items: [{ id: 10, quantity: 2, quantityPaid: 1 }],
      });
    mocks.findFirstOrderItem.mockResolvedValueOnce({
      id: 10,
      orderId: 'ord-1',
      quantity: 2,
      quantityPaid: 0,
    });
    mocks.updateOrderItem.mockResolvedValueOnce({ id: 10, quantityPaid: 1 });

    const res = await PATCH(
      makeReq({
        orderId: 'ord-1',
        itemsToPay: [{ orderItemId: 10, quantityToPay: 1 }],
      })
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      isFullyPaid: false,
      pointsEarned: 0,
      message: 'Pagamento parziale registrato con successo!',
    });
    expect(mocks.updateOrder).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/orders');
  });

  it('completa l’ordine quando è saldato, accredita i punti al cliente e gestisce 404', async () => {
    mocks.findUniqueOrder
      .mockResolvedValueOnce({ id: 'ord-2' })
      .mockResolvedValueOnce({
        id: 'ord-2',
        userId: 'usr-2',
        totalPrice: 20,
        pointsAwarded: false,
        items: [{ id: 20, quantity: 1, quantityPaid: 1 }],
      });
    mocks.findFirstOrderItem.mockResolvedValueOnce({
      id: 20,
      orderId: 'ord-2',
      quantity: 1,
      quantityPaid: 0,
    });
    mocks.updateOrderItem.mockResolvedValueOnce({ id: 20, quantityPaid: 1 });
    mocks.findUniqueUser.mockResolvedValueOnce({
      id: 'usr-2',
      role: 'cliente',
    });
    mocks.findUniqueSetting.mockResolvedValueOnce({
      key: 'points_per_euro',
      value: '10',
    });
    mocks.updateUser.mockResolvedValueOnce({ id: 'usr-2' });
    mocks.updateOrder.mockResolvedValueOnce({ id: 'ord-2', status: 'completed' });

    const res = await PATCH(
      makeReq({
        orderId: 'ord-2',
        itemsToPay: [{ orderItemId: 20, quantityToPay: 1 }],
      })
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      isFullyPaid: true,
      pointsEarned: 200,
      message: 'Ordine saldato e completato con successo!',
    });

    mocks.findUniqueOrder.mockResolvedValueOnce(null);
    expect(
      (
        await PATCH(
          makeReq({
            orderId: 'missing',
            itemsToPay: [{ orderItemId: 20, quantityToPay: 1 }],
          })
        )
      ).status
    ).toBe(404);
  });
});