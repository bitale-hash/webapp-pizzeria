//tests/api/categories-id.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    update: vi.fn(),
    delete: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    category: {
      update: mocks.update,
      delete: mocks.delete,
    },
  },
}));

vi.mock('../../src/lib/auth', () => ({
  requireApiRole: mocks.requireApiRole,
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

import { PUT, DELETE } from '../../src/app/api/categories/[id]/route';

function makePutReq(body?: unknown) {
  return new Request('http://localhost:3000/api/categories/1', {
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

describe('API /api/categories/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocca utenti non admin su PUT e DELETE', async () => {
    mocks.requireApiRole.mockResolvedValue({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });

    const putRes = await PUT(makePutReq({ name: 'Birre' }), makeParams('1'));
    expect(putRes.status).toBe(403);

    const delRes = await DELETE(
      new Request('http://localhost:3000/api/categories/1', {
        method: 'DELETE',
      }),
      makeParams('1')
    );
    expect(delRes.status).toBe(403);
  });

  it('PUT rifiuta ID non valido, array, body vuoto o departmentId booleano (400)', async () => {
    expect((await PUT(makePutReq({ name: 'Test' }), makeParams('abc'))).status).toBe(
      400
    );
    expect((await PUT(makePutReq('{bad'), makeParams('1'))).status).toBe(400);
    expect((await PUT(makePutReq(['a']), makeParams('1'))).status).toBe(400);
    expect((await PUT(makePutReq({}), makeParams('1'))).status).toBe(400);
    expect(
      (await PUT(makePutReq({ departmentId: true }), makeParams('1'))).status
    ).toBe(400);
  });

  it('PUT aggiorna nome con accenti, slug, hasIngredients e departmentId', async () => {
    const updated = {
      id: 2,
      name: 'Frittò & Caffè',
      slug: 'fritto-caffe',
      hasIngredients: false,
      departmentId: null,
    };
    mocks.update.mockResolvedValueOnce(updated);

    const res = await PUT(
      makePutReq({
        name: '  Frittò & Caffè  ',
        hasIngredients: false,
        departmentId: null,
      }),
      makeParams('2')
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ success: true, data: updated });
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: 2 },
      data: {
        name: 'Frittò & Caffè',
        slug: 'fritto-caffe',
        hasIngredients: false,
        departmentId: null,
      },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/menu');
  });

  it('PUT e DELETE gestiscono P2025 (404), P2002 (409), P2003 (400/409) e 500', async () => {
    mocks.update.mockRejectedValueOnce({ code: 'P2025' });
    expect((await PUT(makePutReq({ name: 'X' }), makeParams('99'))).status).toBe(
      404
    );

    mocks.update.mockRejectedValueOnce({ code: 'P2002' });
    expect((await PUT(makePutReq({ name: 'X' }), makeParams('1'))).status).toBe(
      409
    );

    mocks.update.mockRejectedValueOnce({ code: 'P2003' });
    expect(
      (await PUT(makePutReq({ departmentId: 999 }), makeParams('1'))).status
    ).toBe(400);

    mocks.delete.mockRejectedValueOnce({ code: 'P2003' });
    const delConflict = await DELETE(
      new Request('http://localhost:3000/api/categories/1', {
        method: 'DELETE',
      }),
      makeParams('1')
    );
    expect(delConflict.status).toBe(409);

    mocks.delete.mockResolvedValueOnce({});
    const delOk = await DELETE(
      new Request('http://localhost:3000/api/categories/1', {
        method: 'DELETE',
      }),
      makeParams('1')
    );
    expect(delOk.status).toBe(200);
  });
});