//tests/api/cron-cleanup.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mocks = vi.hoisted(() => {
  return {
    cleanupCompletedOrders: vi.fn(),
  };
});

vi.mock('../../src/lib/cleanupOrders', () => ({
  cleanupCompletedOrders: mocks.cleanupCompletedOrders,
}));

import {
  GET,
  POST,
  resetCronCleanupRateStore,
} from '../../src/app/api/cron/cleanup/route';

function makeReq(
  method: 'GET' | 'POST' = 'GET',
  authHeader?: string,
  ip = '192.168.60.10'
) {
  const headers: Record<string, string> = {
    'x-forwarded-for': ip,
  };
  if (authHeader) {
    headers.authorization = authHeader;
  }
  return new Request('http://localhost:3000/api/cron/cleanup', {
    method,
    headers,
  });
}

describe('API /api/cron/cleanup', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    resetCronCleanupRateStore();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    process.env = { ...originalEnv };
    delete process.env.CRON_SECRET;
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it('restituisce 500 in produzione se CRON_SECRET non è configurato', async () => {
    process.env = { ...originalEnv, NODE_ENV: 'production' };
    delete process.env.CRON_SECRET;

    const res = await GET(makeReq('GET'));
    expect(res.status).toBe(500);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({
      success: false,
      error: 'Configurazione cron mancante',
    });
  });

  it('restituisce 401 se il token Bearer non è valido o manca quando CRON_SECRET è impostato', async () => {
    process.env.CRON_SECRET = 'super-secret-cron-token';

    expect((await GET(makeReq('GET'))).status).toBe(401);
    expect(
      (await GET(makeReq('GET', 'Bearer wrong-token'))).status
    ).toBe(401);
  });

  it('esegue cleanupCompletedOrders su GET e POST con token valido', async () => {
    process.env.CRON_SECRET = 'super-secret-cron-token';
    mocks.cleanupCompletedOrders.mockResolvedValueOnce({ deletedCount: 8 });
    mocks.cleanupCompletedOrders.mockResolvedValueOnce({ deletedCount: 3 });

    const getRes = await GET(makeReq('GET', 'Bearer super-secret-cron-token'));
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get('Cache-Control')).toBe('no-store');
    expect(await getRes.json()).toEqual({ success: true, deletedCount: 8 });

    const postRes = await POST(
      makeReq('POST', 'Bearer super-secret-cron-token')
    );
    expect(postRes.status).toBe(200);
    expect(await postRes.json()).toEqual({ success: true, deletedCount: 3 });
  });

  it('gestisce errori inattesi (500) e applica rate limit (429)', async () => {
    process.env.CRON_SECRET = 'super-secret-cron-token';
    mocks.cleanupCompletedOrders.mockRejectedValueOnce(new Error('DB crash'));

    const errRes = await GET(
      makeReq('GET', 'Bearer super-secret-cron-token', '10.20.30.1')
    );
    expect(errRes.status).toBe(500);

    mocks.cleanupCompletedOrders.mockResolvedValue({ deletedCount: 0 });
    for (let i = 0; i < 30; i++) {
      const r = await GET(
        makeReq('GET', 'Bearer super-secret-cron-token', '10.20.30.2')
      );
      expect(r.status).toBe(200);
    }

    const blocked = await GET(
      makeReq('GET', 'Bearer super-secret-cron-token', '10.20.30.2')
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBeTruthy();
  });
});