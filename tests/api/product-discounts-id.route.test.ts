//tests/api/product-discounts-id.route.test


import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    updateDiscount: vi.fn(),
    deleteDiscount: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    productDiscount: {
      update: mocks.updateDiscount,
      delete: mocks.deleteDiscount,
    },
  },
}));

vi.mock('../../src/lib/auth', () => ({
  requireApiRole: mocks.requireApiRole,
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

import { PATCH, DELETE } from '../../src/app/api/product-discounts/[id]/route';

function makePatchReq(body?: unknown) {
  return new Request('http://localhost:3000/api/product-discounts/disc-1', {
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

function makeContext(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe('API /api/product-discounts/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocca non admin su PATCH e DELETE', async () => {
    mocks.requireApiRole.mockResolvedValue({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });

    expect(
      (await PATCH(makePatchReq({ isActive: false }), makeContext('disc-1')))
        .status
    ).toBe(403);
    expect(
      (
        await DELETE(
          new Request('http://localhost:3000/api/product-discounts/disc-1', {
            method: 'DELETE',
          }),
          makeContext('disc-1')
        )
      ).status
    ).toBe(403);
  });

  it('PATCH rifiuta ID non valido, array, JSON non valido o body senza campi validi (400)', async () => {
    expect(
      (await PATCH(makePatchReq({ isActive: true }), makeContext('../bad')))
        .status
    ).toBe(400);
    expect((await PATCH(makePatchReq('{bad'), makeContext('disc-1'))).status).toBe(
      400
    );
    expect(
      (await PATCH(makePatchReq(['isActive']), makeContext('disc-1'))).status
    ).toBe(400);
    expect((await PATCH(makePatchReq({}), makeContext('disc-1'))).status).toBe(
      400
    );
  });

  it('PATCH aggiorna isActive e name, revalida i path e gestisce P2025/P2002', async () => {
    mocks.updateDiscount.mockResolvedValueOnce({
      id: 1,
      name: 'Promo Pranzo',
      isActive: true,
    });

    const res = await PATCH(
      makePatchReq({ name: 'Promo Pranzo', isActive: true }),
      makeContext('1')
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      data: { id: '1', name: 'Promo Pranzo', isActive: true },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      '/admin/product-discounts'
    );

    mocks.updateDiscount.mockRejectedValueOnce({ code: 'P2025' });
    expect(
      (await PATCH(makePatchReq({ isActive: false }), makeContext('999'))).status
    ).toBe(404);

    mocks.updateDiscount.mockRejectedValueOnce({ code: 'P2002' });
    expect(
      (await PATCH(makePatchReq({ name: 'Dup' }), makeContext('1'))).status
    ).toBe(409);
  });

  it('DELETE elimina lo sconto, revalida i path e gestisce P2025/P2003', async () => {
    mocks.deleteDiscount.mockResolvedValueOnce({ id: 'disc-1' });

    const res = await DELETE(
      new Request('http://localhost:3000/api/product-discounts/disc-1', {
        method: 'DELETE',
      }),
      makeContext('disc-1')
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ success: true });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/menu');

    mocks.deleteDiscount.mockRejectedValueOnce({ code: 'P2025' });
    expect(
      (
        await DELETE(
          new Request('http://localhost:3000/api/product-discounts/missing', {
            method: 'DELETE',
          }),
          makeContext('missing')
        )
      ).status
    ).toBe(404);

    mocks.deleteDiscount.mockRejectedValueOnce({ code: 'P2003' });
    expect(
      (
        await DELETE(
          new Request('http://localhost:3000/api/product-discounts/disc-1', {
            method: 'DELETE',
          }),
          makeContext('disc-1')
        )
      ).status
    ).toBe(409);
  });
});