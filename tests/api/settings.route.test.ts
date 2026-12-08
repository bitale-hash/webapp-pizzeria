//tests/api/settings.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    findManySettings: vi.fn(),
    upsertSetting: vi.fn(),
    transaction: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    setting: {
      findMany: mocks.findManySettings,
      upsert: mocks.upsertSetting,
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

import { GET, POST } from '../../src/app/api/settings/route';

function makePostReq(body?: unknown) {
  return new Request('http://localhost:3000/api/settings', {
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

describe('API /api/settings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.transaction.mockImplementation(async (ops: Promise<unknown>[]) =>
      Promise.all(ops)
    );
    mocks.upsertSetting.mockResolvedValue({});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GET restituisce le impostazioni come mappa con Cache-Control: no-store e gestisce 500', async () => {
    mocks.findManySettings.mockResolvedValueOnce([
      { key: 'points_per_euro', value: '10' },
      { key: 'schedule_monday', value: '{"isClosed":false}' },
    ]);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      settings: {
        points_per_euro: '10',
        schedule_monday: '{"isClosed":false}',
      },
    });

    mocks.findManySettings.mockRejectedValueOnce(new Error('DB error'));
    expect((await GET()).status).toBe(500);
  });

  it('POST blocca non admin e rifiuta array, oggetto vuoto o schedule_* con JSON non valido (400)', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });
    expect((await POST(makePostReq({ points_per_euro: 10 }))).status).toBe(
      403
    );

    expect((await POST(makePostReq(['a']))).status).toBe(400);
    expect((await POST(makePostReq({}))).status).toBe(400);
    expect(
      (
        await POST(
          makePostReq({ schedule_tuesday: '{non-json-valido' })
        )
      ).status
    ).toBe(400);
    expect(
      (
        await POST(
          makePostReq({ schedule_tuesday: '["array-non-oggetto"]' })
        )
      ).status
    ).toBe(400);
  });

  it('POST salva le impostazioni in transazione e revalida i path', async () => {
    const res = await POST(
      makePostReq({
        points_per_euro: 15,
        schedule_friday: JSON.stringify({ isClosed: false, hasDinner: true }),
      })
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      message: 'Impostazioni aggiornate con successo',
    });
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.upsertSetting).toHaveBeenCalledTimes(2);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/settings');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/menu');
  });
});