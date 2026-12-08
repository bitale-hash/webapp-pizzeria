//api/ingredients/[id]/affected-products/route.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../../../lib/prisma';
import { requireApiRole } from '../../../../../lib/auth';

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

export async function GET(
  _request: Request,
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
          products: [],
          error:
            parsedId.error.issues[0]?.message || 'ID ingrediente non valido',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const ingredientId = parsedId.data;

    // Cerchiamo i prodotti collegati a questo ingrediente tramite la tabella di giunzione
    const relations = await prisma.productIngredient.findMany({
      where: { ingredientId },
      include: {
        product: {
          select: { name: true },
        },
      },
    });

    // Estraiamo i nomi univoci dei prodotti in cui è presente l'ingrediente
    const productNames = Array.from(
      new Set(
        relations
          .map((rel) => rel.product?.name)
          .filter(
            (name): name is string =>
              typeof name === 'string' && name.trim().length > 0
          )
          .map((name) => name.trim())
      )
    ).sort((a, b) => a.localeCompare(b, 'it'));

    return NextResponse.json(
      { success: true, products: productNames },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('Errore recupero prodotti collegati:', error);
    return NextResponse.json(
      {
        success: false,
        products: [],
        error: 'Errore recupero prodotti collegati',
      },
      { status: 500, headers: noStoreHeaders }
    );
  }
}