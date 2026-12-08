//tests/api/categories.route.test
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
    category: {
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

import { GET, POST } from '../../src/app/api/categories/route';

function makePostReq(body?: unknown) {
  return new Request('http://localhost:3000/api/categories', {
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

describe('API /api/categories', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GET restituisce le categorie ordinate per position asc e gestisce errori 500', async () => {
    const sampleCategories = [
      { id: 1, name: 'Pizze', slug: 'pizze', position: 0 },
      { id: 2, name: 'Birre', slug: 'birre', position: 1 },
    ];
    mocks.findMany.mockResolvedValueOnce(sampleCategories);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      data: sampleCategories,
    });
    expect(mocks.findMany).toHaveBeenCalledWith({
      orderBy: { position: 'asc' },
    });

    mocks.findMany.mockRejectedValueOnce(new Error('DB down'));
    const errRes = await GET();
    expect(errRes.status).toBe(500);
    expect(await errRes.json()).toEqual({
      success: false,
      error: 'Errore recupero categorie',
    });
  });

  it('POST blocca non admin e rifiuta JSON non valido, array, slug vuoto o departmentId booleano (400)', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });
    const forbiddenRes = await POST(makePostReq({ name: 'Pizze' }));
    expect(forbiddenRes.status).toBe(403);

    expect((await POST(makePostReq('{bad'))).status).toBe(400);
    expect((await POST(makePostReq(['Pizze']))).status).toBe(400);
    expect((await POST(makePostReq({ name: '???' }))).status).toBe(400);
    expect(
      (await POST(makePostReq({ name: 'Pizze', departmentId: true }))).status
    ).toBe(400);
  });

  it('POST crea la categoria con slug normalizzato da caratteri accentati e revalida i path', async () => {
    const created = {
      id: 3,
      name: 'Frittò & Caffè',
      slug: 'fritto-caffe',
      hasIngredients: true,
      departmentId: 2,
      position: 2,
    };
    mocks.create.mockResolvedValueOnce(created);

    const res = await POST(
      makePostReq({
        name: '  Frittò & Caffè  ',
        hasIngredients: true,
        departmentId: 2,
      })
    );

    expect(res.status).toBe(201);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ success: true, data: created });
    expect(mocks.create).toHaveBeenCalledWith({
      data: {
        name: 'Frittò & Caffè',
        slug: 'fritto-caffe',
        hasIngredients: true,
        departmentId: 2,
      },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/menu');
  });

  it('POST gestisce P2002 (409), P2003 (400) e errori generici (500)', async () => {
    mocks.create.mockRejectedValueOnce({ code: 'P2002' });
    expect((await POST(makePostReq({ name: 'Pizze' }))).status).toBe(409);

    mocks.create.mockRejectedValueOnce({ code: 'P2003' });
    expect(
      (await POST(makePostReq({ name: 'Pizze', departmentId: 999 }))).status
    ).toBe(400);

    mocks.create.mockRejectedValueOnce(new Error('DB error'));
    expect((await POST(makePostReq({ name: 'Pizze' }))).status).toBe(500);
  });
});