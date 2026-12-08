//tests/api/departments.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    findMany: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    transaction: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    productionDepartment: {
      findMany: mocks.findMany,
      count: mocks.count,
      create: mocks.create,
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

import { GET, POST } from '../../src/app/api/departments/route';

function makePostReq(body?: unknown) {
  return new Request('http://localhost:3000/api/departments', {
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

describe('API /api/departments', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.transaction.mockImplementation(async (cb) =>
      cb({
        productionDepartment: {
          count: mocks.count,
          create: mocks.create,
        },
      })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GET restituisce i reparti con le categorie associate e gestisce 500', async () => {
    const sampleDepts = [
      { id: 1, name: 'Forno', categories: [{ id: 10, name: 'Pizze' }] },
    ];
    mocks.findMany.mockResolvedValueOnce(sampleDepts);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ success: true, data: sampleDepts });
    expect(mocks.findMany).toHaveBeenCalledWith({
      include: { categories: true },
      orderBy: { id: 'asc' },
    });

    mocks.findMany.mockRejectedValueOnce(new Error('DB error'));
    expect((await GET()).status).toBe(500);
  });

  it('POST blocca non admin e rifiuta JSON non valido, array, nome vuoto o booleani (400)', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });
    expect((await POST(makePostReq({ name: 'Bar' }))).status).toBe(403);

    expect((await POST(makePostReq('{bad'))).status).toBe(400);
    expect((await POST(makePostReq(['Bar']))).status).toBe(400);
    expect((await POST(makePostReq({ name: '   ' }))).status).toBe(400);
    expect(
      (await POST(makePostReq({ name: 'Bar', maxCapacity: true }))).status
    ).toBe(400);
  });

  it('POST blocca con 400 se ci sono già 2 reparti di produzione (fixedTimeMinutes: null)', async () => {
    mocks.count.mockResolvedValueOnce(2);

    const res = await POST(
      makePostReq({
        name: 'Terzo Reparto Produzione',
        fixedTimeMinutes: null,
      })
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      success: false,
      error:
        'Limite raggiunto: puoi configurare un massimo di 2 reparti di produzione.',
    });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('POST crea un nuovo reparto, revalida i path e gestisce P2002 (409)', async () => {
    const created = {
      id: 3,
      name: 'Banco Bar',
      maxCapacity: 20,
      cycleTimeMinutes: null,
      fixedTimeMinutes: 3,
    };
    mocks.create.mockResolvedValueOnce(created);

    const res = await POST(
      makePostReq({
        name: '  Banco Bar  ',
        maxCapacity: 20,
        cycleTimeMinutes: '',
        fixedTimeMinutes: 3,
      })
    );

    expect(res.status).toBe(201);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ success: true, data: created });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/departments');

    mocks.transaction.mockRejectedValueOnce({ code: 'P2002' });
    expect((await POST(makePostReq({ name: 'Banco Bar' }))).status).toBe(409);
  });
});