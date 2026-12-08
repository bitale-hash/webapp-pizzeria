//api/product/[id]/route
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { uploadFileToStorage } from '../../../../lib/storage';
import { requireApiRole } from '../../../../lib/auth';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const productIdSchema = z
  .string()
  .trim()
  .min(1, 'ID prodotto non valido')
  .regex(/^\d+$/, 'ID prodotto non valido')
  .transform((val) => Number(val))
  .refine(
    (n) => Number.isSafeInteger(n) && n > 0,
    'ID prodotto non valido'
  );

const strictPriceSchema = z.union([
  z
    .number()
    .finite('Prezzo non valido')
    .min(0, 'Il prezzo non può essere negativo')
    .max(100000, 'Prezzo fuori limite'),
  z
    .string()
    .trim()
    .min(1, 'Prezzo non valido')
    .regex(/^\d+(\.\d+)?$/, 'Prezzo non valido')
    .transform((val) => Number(val))
    .refine(
      (n) => Number.isFinite(n) && n >= 0 && n <= 100000,
      'Prezzo fuori limite'
    ),
]);

const patchProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Il nome del prodotto è obbligatorio')
    .max(150, 'Il nome del prodotto è troppo lungo')
    .optional(),
  description: z
    .string()
    .trim()
    .max(1000, 'La descrizione è troppo lunga')
    .optional(),
  price: strictPriceSchema.optional(),
  categorySlug: z.string().trim().min(1).max(120).optional().nullable(),
  removeImage: z.boolean().optional().default(false),
});

function getPrismaErrorCode(err: unknown): string | undefined {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

function revalidateProductPaths() {
  revalidatePath('/admin/menu');
  revalidatePath('/admin/products');
  revalidatePath('/menu');
  revalidatePath('/');
}

// PATCH: Modifica un prodotto esistente
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const { id: rawId } = await params;
    const parsedId = productIdSchema.safeParse(rawId);
    if (!parsedId.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedId.error.issues[0]?.message || 'ID prodotto non valido',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const id = parsedId.data;

    const existingProduct = await prisma.product.findUnique({
      where: { id },
    });

    if (!existingProduct) {
      return NextResponse.json(
        { success: false, error: 'Prodotto non trovato' },
        { status: 404, headers: noStoreHeaders }
      );
    }

    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json(
        { success: false, error: 'Formato dati non valido' },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const rawName = formData.get('name');
    const rawDescription = formData.get('description');
    const rawPrice = formData.get('price');
    const rawCategorySlug = formData.get('categorySlug');
    const imageEntry = formData.get('image');
    const removeImage = formData.get('removeImage') === 'true';

    const parsedFields = patchProductSchema.safeParse({
      name: typeof rawName === 'string' ? rawName : undefined,
      description:
        typeof rawDescription === 'string' ? rawDescription : undefined,
      price:
        typeof rawPrice === 'string' && rawPrice.trim() !== ''
          ? rawPrice
          : undefined,
      categorySlug:
        typeof rawCategorySlug === 'string' && rawCategorySlug.trim() !== ''
          ? rawCategorySlug
          : undefined,
      removeImage,
    });

    if (!parsedFields.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsedFields.error.issues[0]?.message || 'Dati prodotto non validi',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const name = parsedFields.data.name ?? existingProduct.name;
    const description =
      parsedFields.data.description !== undefined
        ? parsedFields.data.description
        : (existingProduct.description ?? '');
    const price =
      parsedFields.data.price !== undefined
        ? parsedFields.data.price
        : Number(existingProduct.price);
    const categorySlug = parsedFields.data.categorySlug;

    let imageUrl: string | null = existingProduct.image_url;

    if (imageEntry instanceof File && imageEntry.size > 0) {
      if (!ALLOWED_IMAGE_TYPES.has(imageEntry.type)) {
        return NextResponse.json(
          { success: false, error: 'Formato immagine non supportato' },
          { status: 400, headers: noStoreHeaders }
        );
      }
      if (imageEntry.size > MAX_IMAGE_BYTES) {
        return NextResponse.json(
          { success: false, error: 'Immagine troppo grande (massimo 5 MB)' },
          { status: 400, headers: noStoreHeaders }
        );
      }
      imageUrl = await uploadFileToStorage(imageEntry, 'prodotti');
    } else if (parsedFields.data.removeImage) {
      imageUrl = null;
    }

    let categoryId = existingProduct.categoryId;
    if (categorySlug) {
      const category = await prisma.category.findUnique({
        where: { slug: categorySlug },
      });
      if (!category) {
        return NextResponse.json(
          { success: false, error: 'Categoria non trovata' },
          { status: 404, headers: noStoreHeaders }
        );
      }
      categoryId = category.id;
    }

    const updatedProduct = await prisma.product.update({
      where: { id },
      data: {
        name,
        description,
        price,
        image_url: imageUrl,
        categoryId,
      },
      include: {
        category: true,
        ingredients: {
          include: { ingredient: true },
        },
      },
    });

    revalidateProductPaths();

    return NextResponse.json(
      { success: true, data: updatedProduct },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Prodotto non trovato' },
        { status: 404, headers: noStoreHeaders }
      );
    }
    if (code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Conflitto sui dati del prodotto' },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error('Errore PATCH /api/product/[id]:', error);
    return NextResponse.json(
      { success: false, error: "Errore nell'aggiornamento del prodotto" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

// DELETE: Elimina un prodotto dal database
// DELETE: Elimina un prodotto dal database
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };
  console.error('HIT DELETE FILE:', __filename);

  try {
    const authResult = await requireApiRole(['admin']);
    console.error('[DEBUG DELETE /api/product/[id]] auth:', {
      hasError: Boolean(authResult.errorResponse),
      isDevBypass: authResult.isDevBypass,
      userRole: authResult.user?.role,
    });
    if (authResult.errorResponse) return authResult.errorResponse;

    const resolvedParams = await params;
    const parsedId = productIdSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedId.error.issues[0]?.message || 'ID prodotto non valido',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const id = parsedId.data;
    const existingBefore = await prisma.product.findUnique({ where: { id } });
    console.error('[DEBUG DELETE /api/product/[id]] target:', {
      id,
      foundBeforeTx: Boolean(existingBefore),
      existingName: existingBefore?.name ?? null,
    });

    await prisma.$transaction(async (tx) => {
      await tx.productIngredient.deleteMany({
        where: { productId: id },
      });

      await tx.product.delete({
        where: { id },
      });
    });

    revalidateProductPaths();

    return NextResponse.json(
      {
        success: true,
        message: 'Prodotto eliminato con successo',
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    console.error('[DEBUG DELETE /api/product/[id]] catch:', {
      code,
      message: error instanceof Error ? error.message : String(error),
    });
    if (code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Prodotto non trovato' },
        { status: 404, headers: noStoreHeaders }
      );
    }
    if (code === 'P2003') {
      return NextResponse.json(
        {
          success: false,
          error:
            'Impossibile eliminare il prodotto: esistono riferimenti collegati',
        },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error('Errore DELETE /api/product/[id]:', error);
    return NextResponse.json(
      { success: false, error: "Errore nell'eliminazione del prodotto" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}