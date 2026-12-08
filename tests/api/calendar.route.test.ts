//tests/api/calendar.route.test
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    findMany: vi.fn(),
    upsert: vi.fn(),
    requireApiRole: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    calendar_exception: {
      findMany: mocks.findMany,
      upsert: mocks.upsert,
    },
  },
}));

vi.mock('../../src/lib/auth', () => ({
  requireApiRole: mocks.requireApiRole,
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

import { GET, POST } from '../../src/app/api/calendar/route';

function makePostReq(body?: unknown) {
  return new Request('http://localhost:3000/api/calendar', {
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

describe('API /api/calendar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GET recupera le eccezioni da oggi in poi (Europe/Rome) e gestisce errori 500', async () => {
    const sampleExceptions = [
      {
        id: 'ex-1',
        date: '2026-12-25',
        isClosed: true,
        reason: 'Natale',
      },
    ];
    mocks.findMany.mockResolvedValueOnce(sampleExceptions);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: true,
      exceptions: sampleExceptions,
    });
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { date: { gte: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) } },
        orderBy: { date: 'asc' },
      })
    );

    mocks.findMany.mockRejectedValueOnce(new Error('DB error'));
    const errRes = await GET();
    expect(errRes.status).toBe(500);
    expect(await errRes.json()).toEqual({
      success: false,
      error: 'Errore lettura',
    });
  });

  it('POST richiede esclusivamente il ruolo admin e rifiuta payload non validi o array (400)', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });

    const forbiddenRes = await POST(
      makePostReq({ date: '2026-12-31', isClosed: true })
    );
    expect(forbiddenRes.status).toBe(403);
    expect(mocks.requireApiRole).toHaveBeenCalledWith(['admin']);

    expect((await POST(makePostReq('{bad'))).status).toBe(400);
    expect((await POST(makePostReq(['2026-12-31']))).status).toBe(400);
    expect(
      (await POST(makePostReq({ date: '2026-02-30', isClosed: true }))).status
    ).toBe(400);
    expect(
      (
        await POST(
          makePostReq({
            date: '2026-12-10',
            hasLunch: true,
            lunchOpen: '14:00',
            lunchClose: '12:00',
          })
        )
      ).status
    ).toBe(400);
  });

  it('POST normalizza i dati in chiusura o supporta orari notturni per pub/locali', async () => {
    mocks.upsert.mockResolvedValueOnce({
      id: 'ex-closed',
      date: '2026-12-25',
      isClosed: true,
      hasLunch: false,
      lunchOpen: null,
      lunchClose: null,
      hasDinner: false,
      dinnerOpen: null,
      dinnerClose: null,
      reason: 'Chiusura Natale',
    });

    const closedRes = await POST(
      makePostReq({
        date: '2026-12-25',
        isClosed: true,
        hasLunch: true,
        lunchOpen: '12:00',
        lunchClose: '15:00',
        reason: '  Chiusura Natale  ',
      })
    );

    expect(closedRes.status).toBe(200);
    expect(mocks.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { date: '2026-12-25' },
        update: expect.objectContaining({
          isClosed: true,
          hasLunch: false,
          lunchOpen: null,
          lunchClose: null,
          hasDinner: false,
          dinnerOpen: null,
          dinnerClose: null,
          reason: 'Chiusura Natale',
        }),
      })
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/calendar');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/gestione-avanzata');

    // Orario serale/notturno per pub (es. 20:00 -> 01:00)
    mocks.upsert.mockResolvedValueOnce({
      id: 'ex-pub',
      date: '2026-12-12',
      isClosed: false,
      hasDinner: true,
      dinnerOpen: '20:00',
      dinnerClose: '01:00',
    });

    const lateRes = await POST(
      makePostReq({
        date: '2026-12-12',
        isClosed: false,
        hasDinner: true,
        dinnerOpen: '20:00',
        dinnerClose: '01:00',
      })
    );
    expect(lateRes.status).toBe(200);
  });
});