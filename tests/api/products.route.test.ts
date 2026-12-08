//tests/api/products.route.test


import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    findManyProducts: vi.fn(),
    createProduct: vi.fn(),
    findUniqueCategory: vi.fn(),
    requireApiRole: vi.fn(),
    uploadFileToStorage: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    product: {
      findMany: mocks.findManyProducts,
      create: mocks.createProduct,
    },
    category: {
      findUnique: mocks.findUniqueCategory,
    },
  },
}));

vi.mock('../../src/lib/auth', () => ({
  requireApiRole: mocks.requireApiRole,
}));

vi.mock('../../src/lib/storage', () => ({
  uploadFileToStorage: mocks.uploadFileToStorage,
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

import { GET, POST } from '../../src/app/api/products/route';

function makeFormDataRequest(entries: Array<[string, unknown]>) {
  const fd = new FormData();
  for (const [key, value] of entries) {
    if (value instanceof File) {
      fd.append(key, value);
    } else if (value !== undefined && value !== null) {
      fd.append(key, String(value));
    }
  }

  return {
    formData: vi.fn().mockResolvedValue(fd),
  } as unknown as Request;
}

describe('API /api/products', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.uploadFileToStorage.mockResolvedValue(
      'https://storage.example.com/margherita.png'
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GET restituisce i prodotti ordinati con Cache-Control: no-store e gestisce 500', async () => {
    const sampleProducts = [
      { id: 1, name: 'Margherita', price: 7.5, position: 0 },
    ];
    mocks.findManyProducts.mockResolvedValueOnce(sampleProducts);

    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ success: true, data: sampleProducts });
    expect(mocks.findManyProducts).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { position: 'asc' } })
    );

    mocks.findManyProducts.mockRejectedValueOnce(new Error('DB error'));
    expect((await GET()).status).toBe(500);
  });

  it('POST blocca non admin, rifiuta campi mancanti/prezzo non valido (400) o categoria inesistente (404)', async () => {
    mocks.requireApiRole.mockResolvedValueOnce({
      errorResponse: NextResponse.json(
        { success: false, error: 'Accesso negato' },
        { status: 403 }
      ),
    });
    expect(
      (
        await POST(
          makeFormDataRequest([
            ['name', 'Marinara'],
            ['price', '6'],
            ['categorySlug', 'pizze'],
          ])
        )
      ).status
    ).toBe(403);

    expect(
      (
        await POST(
          makeFormDataRequest([
            ['name', 'Marinara'],
            ['price', 'abc'],
            ['categorySlug', 'pizze'],
          ])
        )
      ).status
    ).toBe(400);

    mocks.findUniqueCategory.mockResolvedValueOnce(null);
    expect(
      (
        await POST(
          makeFormDataRequest([
            ['name', 'Marinara'],
            ['price', '6'],
            ['categorySlug', 'inesistente'],
          ])
        )
      ).status
    ).toBe(404);
  });

  it('POST crea un prodotto con ingredienti deduplicati e immagine, revalida i path e gestisce P2002 (409)', async () => {
    mocks.findUniqueCategory.mockResolvedValueOnce({
      id: 3,
      slug: 'pizze',
    });
    mocks.createProduct.mockResolvedValueOnce({
      id: 12,
      name: 'Bufalina',
      description: 'Pomodoro e bufala',
      price: 10.5,
      image_url: 'https://storage.example.com/margherita.png',
      categoryId: 3,
      category: { id: 3, slug: 'pizze' },
      ingredients: [],
    });

    const res = await POST(
      makeFormDataRequest([
        ['name', 'Bufalina'],
        ['description', 'Pomodoro e bufala'],
        ['price', '10.5'],
        ['categorySlug', 'pizze'],
        ['ingredientIds', '4'],
        ['ingredientIds', '4, 9'],
        [
          'image',
          new File(['img'], 'bufalina.png', { type: 'image/png' }),
        ],
      ])
    );

    expect(res.status).toBe(201);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect((await res.json()).data.name).toBe('Bufalina');
    expect(mocks.createProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Bufalina',
          price: 10.5,
          categoryId: 3,
          ingredients: {
            create: [
              { ingredient: { connect: { id: 4 } } },
              { ingredient: { connect: { id: 9 } } },
            ],
          },
        }),
      })
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/menu');

    mocks.findUniqueCategory.mockResolvedValueOnce({ id: 3, slug: 'pizze' });
    mocks.createProduct.mockRejectedValueOnce({ code: 'P2002' });
    expect(
      (
        await POST(
          makeFormDataRequest([
            ['name', 'Bufalina'],
            ['price', '10.5'],
            ['categorySlug', 'pizze'],
          ])
        )
      ).status
    ).toBe(409);
  });
});