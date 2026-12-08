//tests/api/product-id.route.test

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextResponse } from 'next/server';

const mocks = vi.hoisted(() => {
  return {
    findUniqueProduct: vi.fn(),
    updateProduct: vi.fn(),
    deleteProduct: vi.fn(),
    deleteManyProductIngredients: vi.fn(),
    findUniqueCategory: vi.fn(),
    transaction: vi.fn(),
    requireApiRole: vi.fn(),
    uploadFileToStorage: vi.fn(),
    revalidatePath: vi.fn(),
  };
});

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    product: {
      findUnique: mocks.findUniqueProduct,
      update: mocks.updateProduct,
      delete: mocks.deleteProduct,
    },
    category: {
      findUnique: mocks.findUniqueCategory,
    },
    productIngredient: {
      deleteMany: mocks.deleteManyProductIngredients,
    },
    $transaction: mocks.transaction,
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

import { PATCH, DELETE } from '../../src/app/api/products/[id]/route';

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

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe('API /api/product/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.requireApiRole.mockResolvedValue({ errorResponse: null });
    mocks.uploadFileToStorage.mockResolvedValue(
      'https://storage.example.com/pizza.webp'
    );
    mocks.transaction.mockImplementation(async (cb) =>
      cb({
        productIngredient: {
          deleteMany: mocks.deleteManyProductIngredients,
        },
        product: {
          delete: mocks.deleteProduct,
        },
      })
    );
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

    expect((await PATCH(makeFormDataRequest({}), makeParams('1'))).status).toBe(
      403
    );
    expect(
      (
        await DELETE(
          new Request('http://localhost:3000/api/product/1', {
            method: 'DELETE',
          }),
          makeParams('1')
        )
      ).status
    ).toBe(403);
  });

  it('PATCH rifiuta ID non valido (400), prodotto inesistente (404) o immagine non valida (400)', async () => {
    expect((await PATCH(makeFormDataRequest({}), makeParams('0'))).status).toBe(
      400
    );

    mocks.findUniqueProduct.mockResolvedValueOnce(null);
    expect((await PATCH(makeFormDataRequest({}), makeParams('99'))).status).toBe(
      404
    );

    mocks.findUniqueProduct.mockResolvedValueOnce({
      id: 1,
      name: 'Diavola',
      description: '',
      price: 9,
      image_url: null,
      categoryId: 2,
    });
    const badImg = new File(['abc'], 'doc.pdf', { type: 'application/pdf' });
    expect(
      (
        await PATCH(
          makeFormDataRequest({ image: badImg }),
          makeParams('1')
        )
      ).status
    ).toBe(400);
  });

  it('PATCH aggiorna prodotto, categoria e immagine, revalida i path; DELETE elimina in transazione', async () => {
    mocks.findUniqueProduct.mockResolvedValueOnce({
      id: 1,
      name: 'Diavola',
      description: 'Piccante',
      price: 9,
      image_url: null,
      categoryId: 2,
    });
    mocks.findUniqueCategory.mockResolvedValueOnce({
      id: 5,
      slug: 'pizze-speciali',
    });
    mocks.updateProduct.mockResolvedValueOnce({
      id: 1,
      name: 'Diavola Calabrese',
      description: 'Spianata piccante',
      price: 11.5,
      image_url: 'https://storage.example.com/pizza.webp',
      categoryId: 5,
      category: { id: 5, slug: 'pizze-speciali' },
      ingredients: [],
    });

    const res = await PATCH(
      makeFormDataRequest({
        name: 'Diavola Calabrese',
        description: 'Spianata piccante',
        price: '11.5',
        categorySlug: 'pizze-speciali',
        image: new File(['webp-data'], 'pizza.webp', { type: 'image/webp' }),
      }),
      makeParams('1')
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect((await res.json()).data.name).toBe('Diavola Calabrese');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/menu');

    mocks.deleteManyProductIngredients.mockResolvedValueOnce({ count: 2 });
    mocks.deleteProduct.mockResolvedValueOnce({ id: 1 });
    const delRes = await DELETE(
      new Request('http://localhost:3000/api/product/1', { method: 'DELETE' }),
      makeParams('1')
    );
    expect(delRes.status).toBe(200);
    expect(mocks.deleteManyProductIngredients).toHaveBeenCalledWith({
      where: { productId: 1 },
    });
  });
});