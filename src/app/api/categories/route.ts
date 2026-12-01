//  src/app/api/categories/route.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { requireApiRole } from '../../../lib/auth';

const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Il nome è obbligatorio')
    .max(100, 'Il nome è troppo lungo'),
  hasIngredients: z.boolean().optional().default(false),
  departmentId: z
    .union([
      z.coerce.number().int('Reparto non valido').positive('Reparto non valido'),
      z.null(),
    ])
    .optional()
    .default(null),
});

// Funzione di supporto per generare lo slug
const createSlug = (text: string) => {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-');
};

// GET: Ottieni tutte le categorie
export async function GET() {
  try {
    const categories = await prisma.category.findMany({
      orderBy: { position: 'asc' },
    });
    return NextResponse.json({ success: true, data: categories });
  } catch (error) {
    console.error('Errore GET /api/categories:', error);
    return NextResponse.json(
      { success: false, error: 'Errore recupero categorie' },
      { status: 500 }
    );
  }
}

// POST: Crea una nuova categoria (solo Admin)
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

    const parsed = createCategorySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Dati categoria non validi',
        },
        { status: 400 }
      );
    }

    const { name, hasIngredients, departmentId } = parsed.data;
    const slug = createSlug(name);

    if (!slug) {
      return NextResponse.json(
        { success: false, error: 'Il nome deve contenere caratteri validi per lo slug' },
        { status: 400 }
      );
    }

    const newCategory = await prisma.category.create({
      data: {
        name,
        slug,
        hasIngredients,
        departmentId,
      },
    });

    return NextResponse.json({ success: true, data: newCategory }, { status: 201 });
  } catch (error: any) {
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Esiste già una categoria con questo nome o slug' },
        { status: 409 }
      );
    }
    if (error?.code === 'P2003') {
      return NextResponse.json(
        { success: false, error: 'Reparto associato non valido' },
        { status: 400 }
      );
    }
    console.error('Errore POST /api/categories:', error);
    return NextResponse.json(
      { success: false, error: 'Errore creazione categoria' },
      { status: 500 }
    );
  }
}