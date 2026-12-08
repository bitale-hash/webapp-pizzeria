//tests/api/general.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    findFirst: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
    requireApiRole: vi.fn(),
    uploadFileToStorage: vi.fn(),
    uploadBufferToStorage: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    restaurantInfo: {
      findFirst: mocks.findFirst,
      update: mocks.update,
      create: mocks.create,
    },
  },
}));

vi.mock('../../src/lib/auth', () => ({
  requireApiRole: mocks.requireApiRole,
}));

vi.mock('../../src/lib/storage', () => ({
  uploadFileToStorage: mocks.uploadFileToStorage,
  uploadBufferToStorage: mocks.uploadBufferToStorage,
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

import { GET, POST } from '../../src/app/api/general/route';

function makeFormDataRequest(entries: Record<string, unknown>) {
  const fd = new FormData();
  for (const [key, value] of Object.entries(entries)) {
    if (value instanceof File) {
      fd.set(key, value);
    } else if (value !== undefined && value !== null) {
      fd.set(key, String(value));
    }
  }

  return {
    formData: vi.fn().mockResolvedValue(fd),
  } as unknown as Request;
}

describe('API /api/general', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.uploadFileToStorage.mockResolvedValue(
      'https://storage.example.com/img.png'
    );
    mocks.uploadBufferToStorage.mockResolvedValue(
      'https://storage.example.com/qr.png'
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('GET restituisce i dati del ristorante o oggetto vuoto e gestisce 500', async () => {
    mocks.findFirst.mockResolvedValueOnce({
      id: 1,
      restaurantName: 'Pizzeria Bella',
    });
    const res1 = await GET();
    expect(res1.status).toBe(200);
    expect(res1.headers.get('Cache-Control')).toBe('no-store');
    expect(await res1.json()).toEqual({
      id: 1,
      restaurantName: 'Pizzeria Bella',
    });

    mocks.findFirst.mockResolvedValueOnce(null);
    const res2 = await GET();
    expect(await res2.json()).toEqual({});

    mocks.findFirst.mockRejectedValueOnce(new Error('DB error'));
    expect((await GET()).status).toBe(500);
  });

  it('POST blocca non admin, rifiuta file non validi o URL interni/SSRF (400)', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });
    expect((await POST(makeFormDataRequest({}))).status).toBe(403);

    expect(
      (
        await POST(
          makeFormDataRequest({
            webAppUrl: 'http://169.254.169.254/latest/meta-data',
          })
        )
      ).status
    ).toBe(400);

    const bigFile = new File([new Uint8Array(6 * 1024 * 1024)], 'huge.png', {
      type: 'image/png',
    });
    expect(
      (
        await POST(
          makeFormDataRequest({
            presentationImage: bigFile,
          })
        )
      ).status
    ).toBe(400);
  });

  it(
    'POST salva dati, carica file immagine e genera/carica QR code revalidando i path',
    async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce({
        ok: true,
        headers: new Headers({ 'content-type': 'image/png' }),
        arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer,
      });
      vi.stubGlobal('fetch', fetchMock);

      mocks.findFirst.mockResolvedValueOnce(null);
      mocks.create.mockImplementationOnce(async ({ data }) => ({
        id: 1,
        ...data,
      }));

      const req = makeFormDataRequest({
        restaurantName: 'Pizzeria Da Cesare',
        email: 'info@dacesare.it',
        webAppUrl: 'https://dacesare.it',
        generateQr: 'true',
        presentationImage: new File(['fake-png'], 'hero.png', {
          type: 'image/png',
        }),
      });

      const res = await POST(req);

      expect(res.status).toBe(200);
      expect(res.headers.get('Cache-Control')).toBe('no-store');
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.restaurantName).toBe('Pizzeria Da Cesare');
      expect(json.data.presentationImage).toBe(
        'https://storage.example.com/img.png'
      );
      expect(json.data.qrCodeUrl).toBe('https://storage.example.com/qr.png');
      expect(mocks.revalidatePath).toHaveBeenCalledWith('/');
    },
    10000
  );
});
