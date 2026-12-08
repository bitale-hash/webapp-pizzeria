//api/category-ingredients/route

import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { requireApiRole } from '../../../lib/auth';

const strictPositiveIntSchema = z.union([
  z.number().int('ID non valido').positive('ID non valido'),
  z
    .string()
    .trim()
    .min(1, 'ID non valido')
    .regex(/^\d+$/, 'ID non valido')
    .transform((val) => Number(val))
    .refine((n) => Number.isSafeInteger(n) && n > 0, 'ID non valido'),
]);

const strictQuantitySchema = z.union([
  z
    .number()
    .finite('Grammatura non valida')
    .min(0, 'La grammatura non può essere negativa')
    .max(100000, 'Grammatura fuori limite'),
  z
    .string()
    .trim()
    .min(1, 'Grammatura non valida')
    .regex(/^\d+(\.\d+)?$/, 'Grammatura non valida')
    .transform((val) => Number(val))
    .refine(
      (n) => Number.isFinite(n) && n >= 0 && n <= 100000,
      'Grammatura fuori limite'
    ),
]);

const updateGrammagesSchema = z.object({
  items: z
    .array(
      z.object({
        categoryId: strictPositiveIntSchema,
        ingredientId: strictPositiveIntSchema,
        quantity: strictQuantitySchema,
      })
    )
    .min(1, 'È necessario fornire almeno un elemento da aggiornare')
    .max(2000, 'Troppi elementi in una singola richiesta')
    .refine(
      (items) => {
        const seen = new Set<string>();
        for (const item of items) {
          const key = `${item.categoryId}:${item.ingredientId}`;
          if (seen.has(key)) return false;
          seen.add(key);
        }
        return true;
      },
      {
        message:
          'Combinazioni categoria/ingrediente duplicate nella richiesta',
      }
    ),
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

// GET: Restituisce le categorie con hasIngredients = true, tutti gli ingredienti e le grammature salvate
export async function GET() {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const categories = await prisma.category.findMany({
      where: { hasIngredients: true },
      orderBy: { position: 'asc' },
    });

    const ingredients = await prisma.ingredient.findMany({
      orderBy: { name: 'asc' },
    });

    const categoryIngredients = await prisma.categoryIngredient.findMany();

    return NextResponse.json(
      {
        success: true,
        categories,
        ingredients,
        categoryIngredients,
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('Errore recupero grammature:', error);
    return NextResponse.json(
      { success: false, error: 'Errore recupero grammature' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

// PUT: Salva in blocco o aggiorna le quantità per le categorie (solo Admin)
export async function PUT(request: Request) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const rawBody = await request.json().catch(() => null);
    if (!isPlainRecord(rawBody)) {
      return NextResponse.json(
        { success: false, error: 'Corpo della richiesta non valido' },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const parsed = updateGrammagesSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Formato dati non valido',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const { items } = parsed.data;

    await prisma.$transaction(
      items.map((item) =>
        prisma.categoryIngredient.upsert({
          where: {
            categoryId_ingredientId: {
              categoryId: item.categoryId,
              ingredientId: item.ingredientId,
            },
          },
          update: {
            quantity: item.quantity,
          },
          create: {
            categoryId: item.categoryId,
            ingredientId: item.ingredientId,
            quantity: item.quantity,
          },
        })
      )
    );

    revalidatePath('/admin/category-ingredients');
    revalidatePath('/admin/gestione-avanzata');

    return NextResponse.json(
      {
        success: true,
        message: 'Grammature aggiornate con successo',
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === 'P2003') {
      return NextResponse.json(
        { success: false, error: 'Categoria o ingrediente non valido' },
        { status: 400, headers: noStoreHeaders }
      );
    }
    console.error('Errore durante il salvataggio PUT:', error);
    return NextResponse.json(
      { success: false, error: 'Errore durante il salvataggio' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}