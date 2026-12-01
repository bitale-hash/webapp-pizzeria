//api/category-ingredients/route
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { requireApiRole } from '../../../lib/auth';

const updateGrammagesSchema = z.object({
  items: z
    .array(
      z.object({
        categoryId: z.coerce
          .number()
          .int('ID categoria non valido')
          .positive('ID categoria non valido'),
        ingredientId: z.coerce
          .number()
          .int('ID ingrediente non valido')
          .positive('ID ingrediente non valido'),
        quantity: z.coerce
          .number()
          .finite('Grammatura non valida')
          .min(0, 'La grammatura non può essere negativa')
          .max(100000, 'Grammatura fuori limite'),
      })
    )
    .min(1, 'È necessario fornire almeno un elemento da aggiornare')
    .max(2000, 'Troppi elementi in una singola richiesta'),
});

// GET: Restituisce le categorie con hasIngredients = true, tutti gli ingredienti e le grammature salvate
export async function GET() {
  try {
    const categories = await prisma.category.findMany({
      where: { hasIngredients: true },
      orderBy: { position: 'asc' },
    });

    const ingredients = await prisma.ingredient.findMany({
      orderBy: { name: 'asc' },
    });

    const categoryIngredients = await prisma.categoryIngredient.findMany();

    return NextResponse.json({
      success: true,
      categories,
      ingredients,
      categoryIngredients,
    });
  } catch (error) {
    console.error('Errore recupero grammature:', error);
    return NextResponse.json(
      { success: false, error: 'Errore recupero grammature' },
      { status: 500 }
    );
  }
}

// PUT: Salva in blocco o aggiorna le quantità per le categorie (solo Admin)
export async function PUT(request: Request) {
  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Corpo della richiesta non valido' },
        { status: 400 }
      );
    }

    const parsed = updateGrammagesSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Formato dati non valido',
        },
        { status: 400 }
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

    return NextResponse.json({
      success: true,
      message: 'Grammature aggiornate con successo',
    });
  } catch (error: any) {
    if (error?.code === 'P2003') {
      return NextResponse.json(
        { success: false, error: 'Categoria o ingrediente non valido' },
        { status: 400 }
      );
    }
    console.error('Errore durante il salvataggio PUT:', error);
    return NextResponse.json(
      { success: false, error: 'Errore durante il salvataggio' },
      { status: 500 }
    );
  }
}