//  src/app/api/categories/route.ts
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { requireApiRole } from '../../../lib/auth';

const departmentIdSchema = z
  .union([
    z.number().int('Reparto non valido').positive('Reparto non valido'),
    z
      .string()
      .trim()
      .min(1)
      .regex(/^\d+$/, 'Reparto non valido')
      .transform((val) => Number(val))
      .refine(
        (n) => Number.isSafeInteger(n) && n > 0,
        'Reparto non valido'
      ),
    z.null(),
  ])
  .optional()
  .default(null);

const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Il nome è obbligatorio')
    .max(100, 'Il nome è troppo lungo'),
  hasIngredients: z.boolean().optional().default(false),
  departmentId: departmentIdSchema,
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

// Funzione di supporto per generare lo slug mantenendo i caratteri italiani leggibili
const createSlug = (text: string): string => {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

function revalidateCategoryPaths() {
  revalidatePath('/menu');
  revalidatePath('/admin/categories');
  revalidatePath('/admin/menu');
}

// GET: Ottieni tutte le categorie
export async function GET() {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const categories = await prisma.category.findMany({
      orderBy: { position: 'asc' },
    });
    return NextResponse.json(
      { success: true, data: categories },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('Errore GET /api/categories:', error);
    return NextResponse.json(
      { success: false, error: 'Errore recupero categorie' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

// POST: Crea una nuova categoria (solo Admin)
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

    const parsed = createCategorySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsed.error.issues[0]?.message || 'Dati categoria non validi',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const { name, hasIngredients, departmentId } = parsed.data;
    const slug = createSlug(name);

    if (!slug) {
      return NextResponse.json(
        {
          success: false,
          error: 'Il nome deve contenere caratteri validi per lo slug',
        },
        { status: 400, headers: noStoreHeaders }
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

    revalidateCategoryPaths();

    return NextResponse.json(
      { success: true, data: newCategory },
      { status: 201, headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2002') {
      return NextResponse.json(
        {
          success: false,
          error: 'Esiste già una categoria con questo nome o slug',
        },
        { status: 409, headers: noStoreHeaders }
      );
    }
    if (code === 'P2003') {
      return NextResponse.json(
        { success: false, error: 'Reparto associato non valido' },
        { status: 400, headers: noStoreHeaders }
      );
    }
    console.error('Errore POST /api/categories:', error);
    return NextResponse.json(
      { success: false, error: 'Errore creazione categoria' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}