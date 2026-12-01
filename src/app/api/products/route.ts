//api/products/route
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { uploadFileToStorage } from '../../../lib/storage';
import { requireApiRole } from '../../../lib/auth';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const createProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Nome, prezzo e categoria sono obbligatori')
    .max(150, 'Il nome del prodotto è troppo lungo'),
  description: z
    .string()
    .trim()
    .max(1000, 'La descrizione è troppo lunga')
    .optional()
    .default(''),
  price: z.coerce
    .number()
    .finite('Prezzo non valido')
    .min(0, 'Il prezzo non può essere negativo')
    .max(100000, 'Prezzo fuori limite'),
  categorySlug: z
    .string()
    .trim()
    .min(1, 'Nome, prezzo e categoria sono obbligatori')
    .max(120, 'Categoria non valida'),
  ingredientIds: z
    .array(z.coerce.number().int('ID ingrediente non valido').positive())
    .max(200, 'Troppi ingredienti collegati')
    .optional()
    .default([]),
});

// GET: Recupera tutti i prodotti
export async function GET() {
  try {
    const products = await prisma.product.findMany({
      include: {
        category: true,
        ingredients: {
          include: {
            ingredient: true,
          },
        },
      },
      orderBy: { position: 'asc' },
    });

    return NextResponse.json({ success: true, data: products });
  } catch (error) {
    console.error('Errore GET /api/products:', error);
    return NextResponse.json(
      { success: false, error: 'Errore nel recupero dei prodotti' },
      { status: 500 }
    );
  }
}

// POST: Crea un nuovo prodotto (con supporto a FormData e immagini)
export async function POST(request: Request) {
  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json(
        { success: false, error: 'Formato dati non valido' },
        { status: 400 }
      );
    }

    const rawName = formData.get('name');
    const rawDescription = formData.get('description');
    const rawPrice = formData.get('price');
    const rawCategorySlug = formData.get('categorySlug');
    const imageEntry = formData.get('image');
    const rawIngredientIds = formData
      .getAll('ingredientIds')
      .map((id) => (typeof id === 'string' ? id.trim() : ''))
      .filter((id) => id !== '');

    const parsed = createProductSchema.safeParse({
      name: typeof rawName === 'string' ? rawName : '',
      description: typeof rawDescription === 'string' ? rawDescription : '',
      price: typeof rawPrice === 'string' ? rawPrice : '',
      categorySlug: typeof rawCategorySlug === 'string' ? rawCategorySlug : '',
      ingredientIds: rawIngredientIds,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Nome, prezzo e categoria sono obbligatori',
        },
        { status: 400 }
      );
    }

    const { name, description, price, categorySlug } = parsed.data;
    const ingredientIds = Array.from(new Set(parsed.data.ingredientIds));

    let imageUrl: string | null = null;

    if (imageEntry instanceof File && imageEntry.size > 0) {
      if (!ALLOWED_IMAGE_TYPES.has(imageEntry.type)) {
        return NextResponse.json(
          { success: false, error: 'Formato immagine non supportato' },
          { status: 400 }
        );
      }
      if (imageEntry.size > MAX_IMAGE_BYTES) {
        return NextResponse.json(
          { success: false, error: 'Immagine troppo grande (massimo 5 MB)' },
          { status: 400 }
        );
      }
      imageUrl = await uploadFileToStorage(imageEntry, 'prodotti');
    }

    const category = await prisma.category.findUnique({
      where: { slug: categorySlug },
    });

    if (!category) {
      return NextResponse.json(
        { success: false, error: 'Categoria non trovata' },
        { status: 404 }
      );
    }

    const newProduct = await prisma.product.create({
      data: {
        name,
        description,
        price,
        image_url: imageUrl,
        categoryId: category.id,
        ingredients: {
          create:
            ingredientIds.length > 0
              ? ingredientIds.map((ingId: number) => ({
                  ingredient: { connect: { id: ingId } },
                }))
              : [],
        },
      },
      include: {
        category: true,
        ingredients: {
          include: { ingredient: true },
        },
      },
    });

    return NextResponse.json({ success: true, data: newProduct }, { status: 201 });
  } catch (error: any) {
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Esiste già un prodotto con questi dati' },
        { status: 409 }
      );
    }
    if (error?.code === 'P2025' || error?.code === 'P2003') {
      return NextResponse.json(
        { success: false, error: 'Uno o più ingredienti selezionati non esistono' },
        { status: 400 }
      );
    }
    console.error('Errore POST /api/products:', error);
    return NextResponse.json(
      { success: false, error: 'Errore nella creazione del prodotto' },
      { status: 500 }
    );
  }
}