//tests/api/orders-id.route.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    findUniqueOrder: vi.fn(),
    findUniqueUser: vi.fn(),
    findUniqueSetting: vi.fn(),
    updateUser: vi.fn(),
    updateOrder: vi.fn(),
    deleteOrder: vi.fn(),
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
      delete: mocks.deleteOrder,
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

import { PATCH, DELETE } from '../../src/app/api/orders/[id]/route';

function makePatchReq(body?: unknown) {
  return new Request('http://localhost:3000/api/orders/ord-1', {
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

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe('API /api/orders/[id]', () => {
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

  it('blocca utenti non autorizzati su PATCH e non admin su DELETE', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });
    expect(
      (await PATCH(makePatchReq({ status: 'preparing' }), makeParams('ord-1')))
        .status
    ).toBe(403);

    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Solo admin' },
        { status: 403 }
      ),
    });
    expect(
      (
        await DELETE(
          new Request('http://localhost:3000/api/orders/ord-1', {
            method: 'DELETE',
          }),
          makeParams('ord-1')
        )
      ).status
    ).toBe(403);
  });

  it('PATCH rifiuta ID non valido, array, JSON non valido o body vuoto (400)', async () => {
    expect(
      (await PATCH(makePatchReq({ status: 'completed' }), makeParams('../x')))
        .status
    ).toBe(400);
    expect((await PATCH(makePatchReq('{bad'), makeParams('ord-1'))).status).toBe(
      400
    );
    expect(
      (await PATCH(makePatchReq(['completed']), makeParams('ord-1'))).status
    ).toBe(400);
    expect((await PATCH(makePatchReq({}), makeParams('ord-1'))).status).toBe(
      400
    );
  });

  it('PATCH completa un ordine, accredita i punti fedeltà una sola volta al cliente e revalida i path', async () => {
    mocks.findUniqueOrder.mockResolvedValueOnce({
      id: 'ord-1',
      userId: 'usr-1',
      status: 'preparing',
      totalPrice: '25.50',
      pointsAwarded: false,
    });
    mocks.findUniqueUser.mockResolvedValueOnce({
      id: 'usr-1',
      role: 'cliente',
    });
    mocks.findUniqueSetting.mockResolvedValueOnce({
      key: 'points_per_euro',
      value: '10',
    });
    mocks.updateUser.mockResolvedValueOnce({ id: 'usr-1' });
    mocks.updateOrder.mockResolvedValueOnce({
      id: 'ord-1',
      status: 'completed',
      pointsAwarded: true,
    });

    const res = await PATCH(
      makePatchReq({ status: 'completed' }),
      makeParams('ord-1')
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      order: { id: 'ord-1', status: 'completed', pointsAwarded: true },
      pointsEarned: 255,
    });
    expect(mocks.updateUser).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'usr-1' },
        data: expect.objectContaining({
          points: { increment: 255 },
          lastOrderAt: expect.any(Date),
        }),
      })
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/orders');
  });

  it('PATCH non accredita punti se l’utente dell’ordine non è cliente', async () => {
    mocks.findUniqueOrder.mockResolvedValueOnce({
      id: 'ord-staff',
      userId: 'usr-staff',
      status: 'preparing',
      totalPrice: 30,
      pointsAwarded: false,
    });
    mocks.findUniqueUser.mockResolvedValueOnce({
      id: 'usr-staff',
      role: 'gestore',
    });
    mocks.updateOrder.mockResolvedValueOnce({
      id: 'ord-staff',
      status: 'completed',
      pointsAwarded: false,
    });

    const res = await PATCH(
      makePatchReq({ status: 'completed' }),
      makeParams('ord-staff')
    );

    expect(res.status).toBe(200);
    expect((await res.json()).pointsEarned).toBe(0);
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it('PATCH non riaccredita punti se pointsAwarded è già true e gestisce 404; DELETE gestisce P2003 (409)', async () => {
    mocks.findUniqueOrder.mockResolvedValueOnce({
      id: 'ord-1',
      userId: 'usr-1',
      status: 'completed',
      totalPrice: 30,
      pointsAwarded: true,
    });
    mocks.findUniqueUser.mockResolvedValueOnce({
      id: 'usr-1',
      role: 'cliente',
    });
    mocks.updateOrder.mockResolvedValueOnce({
      id: 'ord-1',
      status: 'completed',
      pointsAwarded: true,
    });

    const res = await PATCH(
      makePatchReq({ status: 'completed' }),
      makeParams('ord-1')
    );
    expect(res.status).toBe(200);
    expect((await res.json()).pointsEarned).toBe(0);
    expect(mocks.updateUser).toHaveBeenCalledTimes(1);
    expect(mocks.updateUser).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'usr-1' },
        data: { lastOrderAt: expect.any(Date) },
      })
    );

    mocks.findUniqueOrder.mockResolvedValueOnce(null);
    expect(
      (await PATCH(makePatchReq({ status: 'completed' }), makeParams('missing')))
        .status
    ).toBe(404);

    mocks.deleteOrder.mockRejectedValueOnce({ code: 'P2003' });
    const delRes = await DELETE(
      new Request('http://localhost:3000/api/orders/ord-1', {
        method: 'DELETE',
      }),
      makeParams('ord-1')
    );
    expect(delRes.status).toBe(409);
  });
});