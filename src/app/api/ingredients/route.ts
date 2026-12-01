//api/ingredients/route.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { requireApiRole } from '../../../lib/auth';

const nonNegativePriceSchema = z.coerce
  .number()
  .finite('Prezzo non valido')
  .min(0, 'Il prezzo non può essere negativo')
  .max(100000, 'Prezzo fuori limite');

const createIngredientSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Nome e prezzo sono obbligatori')
    .max(120, 'Il nome è troppo lungo'),
  price: nonNegativePriceSchema,
  pricePerKg: nonNegativePriceSchema.optional(),
  price_per_kg: nonNegativePriceSchema.optional(),
  isSpecial: z.boolean().optional().default(false),
});

// GET: Ottieni tutti gli ingredienti dal database
export async function GET() {
  try {
    const ingredients = await prisma.ingredient.findMany({
      orderBy: { id: 'asc' },
    });

    // Mappatura pulita e trasparente dal database al frontend
    const formattedIngredients = ingredients.map((ing: any) => ({
      id: ing.id,
      name: ing.name,
      price: ing.price,
      pricePerKg: ing.pricePerKg ?? ing.price_per_kg,
      inStock: ing.inStock ?? ing.in_stock ?? true,
      isSpecial: ing.isSpecial ?? ing.is_special ?? false,
    }));

    return NextResponse.json({ success: true, data: formattedIngredients });
  } catch (error) {
    console.error('Errore GET ingredienti:', error);
    return NextResponse.json(
      { success: false, data: [], error: 'Errore recupero ingredienti' },
      { status: 500 }
    );
  }
}

// POST: Crea un nuovo ingrediente nel database (solo Admin)
export async function POST(request: Request) {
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

    const parsed = createIngredientSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Nome e prezzo sono obbligatori',
        },
        { status: 400 }
      );
    }

    const { name, price, pricePerKg, price_per_kg, isSpecial } = parsed.data;
    const finalPricePerKg =
      pricePerKg !== undefined ? pricePerKg : (price_per_kg ?? 0);

    const newIngredient = await prisma.ingredient.create({
      data: {
        name,
        price,
        pricePerKg: finalPricePerKg,
        inStock: true,
        isSpecial,
      },
    });

    return NextResponse.json({ success: true, data: newIngredient }, { status: 201 });
  } catch (error: any) {
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Esiste già un ingrediente con questo nome' },
        { status: 409 }
      );
    }
    console.error('Errore POST ingredienti:', error);
    return NextResponse.json(
      { success: false, error: 'Errore creazione ingrediente' },
      { status: 500 }
    );
  }
}