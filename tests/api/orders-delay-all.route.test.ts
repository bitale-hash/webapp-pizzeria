//tests/api/orders-delay-all.route.test


import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    findManyOrders: vi.fn(),
    updateOrder: vi.fn(),
    transaction: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    order: {
      findMany: mocks.findManyOrders,
      update: mocks.updateOrder,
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

import {
  POST,
  resetOrdersDelayAllRateStore,
} from '../../src/app/api/orders/delay-all/route';

function makeReq(body?: unknown, ip = '192.168.70.10') {
  return new Request('http://localhost:3000/api/orders/delay-all', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-forwarded-for': ip,
    },
    body:
      body !== undefined
        ? typeof body === 'string'
          ? body
          : JSON.stringify(body)
        : undefined,
  });
}

describe('API /api/orders/delay-all', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetOrdersDelayAllRateStore();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.transaction.mockImplementation(async (cb) =>
      cb({
        order: {
          findMany: mocks.findManyOrders,
          update: mocks.updateOrder,
        },
      })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocca utenti non autorizzati', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });

    const res = await POST(makeReq({ minutes: 10 }));
    expect(res.status).toBe(403);
  });

  it('rifiuta JSON non valido, array, minuti fuori range o booleani (400)', async () => {
    expect((await POST(makeReq('{bad'))).status).toBe(400);
    expect((await POST(makeReq([15]))).status).toBe(400);
    expect((await POST(makeReq({ minutes: 0 }))).status).toBe(400);
    expect((await POST(makeReq({ minutes: 300 }))).status).toBe(400);
    expect((await POST(makeReq({ minutes: true }))).status).toBe(400);
  });

  it('posticipa gli orari degli ordini attivi (incluso passaggio mezzanotte e ASAP) e revalida i path', async () => {
    mocks.findManyOrders.mockResolvedValueOnce([
      { id: 'ord-1', pickupTime: '23:50' },
      { id: 'ord-2', pickupTime: 'ASAP' },
    ]);
    mocks.updateOrder.mockResolvedValue({});

    const res = await POST(makeReq({ minutes: '20' }));
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      updatedCount: 2,
      minutes: 20,
      message:
        'Tutti gli 2 ordini attivi sono stati posticipati di 20 minuti.',
    });
    expect(mocks.updateOrder).toHaveBeenCalledWith({
      where: { id: 'ord-1' },
      data: { pickupTime: '00:10' },
    });
    expect(mocks.updateOrder).toHaveBeenCalledWith({
      where: { id: 'ord-2' },
      data: { pickupTime: 'ASAP' },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/cucina');
  });

  it('gestisce errori inattesi (500) e applica rate limit (429)', async () => {
    mocks.transaction.mockRejectedValueOnce(new Error('DB failure'));
    expect((await POST(makeReq({ minutes: 15 }, '10.40.1.1'))).status).toBe(
      500
    );

    mocks.findManyOrders.mockResolvedValue([]);
    for (let i = 0; i < 20; i++) {
      const r = await POST(makeReq({}, '10.40.1.2'));
      expect(r.status).toBe(200);
    }

    const blocked = await POST(makeReq({}, '10.40.1.2'));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBeTruthy();
  });
});