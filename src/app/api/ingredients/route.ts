//api/ingredients/route.ts
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { requireApiRole } from '../../../lib/auth';

const strictNonNegativeNumberSchema = z.union([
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

const createIngredientSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Nome e prezzo sono obbligatori')
    .max(120, 'Il nome è troppo lungo'),
  price: strictNonNegativeNumberSchema,
  pricePerKg: strictNonNegativeNumberSchema.optional(),
  price_per_kg: strictNonNegativeNumberSchema.optional(),
  isSpecial: z.boolean().optional().default(false),
});

type IngredientRecord = {
  id: number | string;
  name: string;
  price: unknown;
  pricePerKg?: unknown;
  price_per_kg?: unknown;
  inStock?: unknown;
  in_stock?: unknown;
  isSpecial?: unknown;
  is_special?: unknown;
};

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

function formatIngredient(ing: IngredientRecord) {
  return {
    id: ing.id,
    name: ing.name,
    price: Number(ing.price),
    pricePerKg: Number(ing.pricePerKg ?? ing.price_per_kg ?? 0),
    inStock: Boolean(ing.inStock ?? ing.in_stock ?? true),
    isSpecial: Boolean(ing.isSpecial ?? ing.is_special ?? false),
  };
}

function revalidateIngredientPaths() {
  revalidatePath('/admin/ingredients');
  revalidatePath('/admin/menu');
  revalidatePath('/menu');
}

// GET: Ottieni tutti gli ingredienti dal database
export async function GET() {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const ingredients = await prisma.ingredient.findMany({
      orderBy: { id: 'asc' },
    });

    const formattedIngredients = ingredients.map(formatIngredient);

    return NextResponse.json(
      { success: true, data: formattedIngredients },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('Errore GET ingredienti:', error);
    return NextResponse.json(
      { success: false, data: [], error: 'Errore recupero ingredienti' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

// POST: Crea un nuovo ingrediente nel database (solo Admin)
export async function POST(request: Request) {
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

    const parsed = createIngredientSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsed.error.issues[0]?.message ||
            'Nome e prezzo sono obbligatori',
        },
        { status: 400, headers: noStoreHeaders }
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

    revalidateIngredientPaths();

    return NextResponse.json(
      { success: true, data: formatIngredient(newIngredient) },
      { status: 201, headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Esiste già un ingrediente con questo nome' },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error('Errore POST ingredienti:', error);
    return NextResponse.json(
      { success: false, error: 'Errore creazione ingrediente' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}