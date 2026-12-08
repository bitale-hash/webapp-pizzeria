//api/ingredients/[id]/route.ts
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

const ingredientIdSchema = z
  .string()
  .trim()
  .min(1, 'ID ingrediente non valido')
  .regex(/^\d+$/, 'ID ingrediente non valido')
  .transform((val) => Number(val))
  .refine(
    (n) => Number.isSafeInteger(n) && n > 0,
    'ID ingrediente non valido'
  );

const strictPricePerKgSchema = z.union([
  z
    .number()
    .finite('Prezzo al kg non valido')
    .min(0, 'Il prezzo al kg non può essere negativo')
    .max(100000, 'Prezzo al kg fuori limite'),
  z
    .string()
    .trim()
    .min(1, 'Prezzo al kg non valido')
    .regex(/^\d+(\.\d+)?$/, 'Prezzo al kg non valido')
    .transform((val) => Number(val))
    .refine(
      (n) => Number.isFinite(n) && n >= 0 && n <= 100000,
      'Prezzo al kg fuori limite'
    ),
]);

const updateIngredientSchema = z.object({
  inStock: z.boolean().optional(),
  pricePerKg: strictPricePerKgSchema.optional(),
});

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function getPrismaErrorCode(err: unknown): string | undefined {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

function revalidateIngredientPaths() {
  revalidatePath('/admin/ingredients');
  revalidatePath('/admin/menu');
  revalidatePath('/menu');
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole([
      'admin',
      'gestore',
      'pizzaiolo',
    ]);
    if (errorResponse) return errorResponse;

    const resolvedParams = await params;
    const parsedId = ingredientIdSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsedId.error.issues[0]?.message || 'ID ingrediente non valido',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const rawBody = await request.json().catch(() => null);
    if (!isPlainRecord(rawBody)) {
      return NextResponse.json(
        { success: false, error: 'Corpo della richiesta non valido' },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const parsedBody = updateIngredientSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsedBody.error.issues[0]?.message || 'Dati ingrediente non validi',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const { inStock, pricePerKg } = parsedBody.data;
    const updateData: { inStock?: boolean; pricePerKg?: number } = {};

    if (inStock !== undefined) {
      updateData.inStock = inStock;
    }

    if (pricePerKg !== undefined) {
      updateData.pricePerKg = pricePerKg;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, error: 'Nessun dato da aggiornare' },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const updatedIngredient = await prisma.ingredient.update({
      where: { id: parsedId.data },
      data: updateData,
    });

    revalidateIngredientPaths();

    return NextResponse.json(
      { success: true, ingredient: updatedIngredient },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Ingrediente non trovato' },
        { status: 404, headers: noStoreHeaders }
      );
    }
    console.error('Errore dettagliato PUT ingredienti:', error);
    return NextResponse.json(
      { success: false, error: 'Errore aggiornamento ingrediente' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['admin', 'gestore']);
    if (errorResponse) return errorResponse;

    const resolvedParams = await params;
    const parsedId = ingredientIdSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsedId.error.issues[0]?.message || 'ID ingrediente non valido',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const id = parsedId.data;

    await prisma.$transaction(async (tx) => {
      const productIngredients = await tx.productIngredient.findMany({
        where: { ingredientId: id },
        select: { productId: true },
      });

      const productIdsToDelete = Array.from(
        new Set(productIngredients.map((pi) => pi.productId))
      );

      await tx.productIngredient.deleteMany({
        where: { ingredientId: id },
      });

      if (productIdsToDelete.length > 0) {
        await tx.product.deleteMany({
          where: { id: { in: productIdsToDelete } },
        });
      }

      await tx.ingredient.delete({
        where: { id },
      });
    });

    revalidateIngredientPaths();

    return NextResponse.json(
      {
        success: true,
        message: 'Ingrediente e prodotti correlati eliminati con successo',
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Ingrediente non trovato' },
        { status: 404, headers: noStoreHeaders }
      );
    }
    if (code === 'P2003') {
      return NextResponse.json(
        {
          success: false,
          error:
            'Impossibile eliminare l’ingrediente: esistono riferimenti non eliminabili',
        },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error("Errore durante l'eliminazione dell'ingrediente:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Errore durante l'eliminazione dell'ingrediente",
      },
      { status: 500, headers: noStoreHeaders }
    );
  }
}