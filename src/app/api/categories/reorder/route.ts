//api/categories/reorder/route.ts
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

const strictPositiveIntSchema = z.union([
  z.number().int('ID categoria non valido').positive('ID categoria non valido'),
  z
    .string()
    .trim()
    .min(1, 'ID categoria non valido')
    .regex(/^\d+$/, 'ID categoria non valido')
    .transform((val) => Number(val))
    .refine(
      (n) => Number.isSafeInteger(n) && n > 0,
      'ID categoria non valido'
    ),
]);

const strictNonNegativeIntSchema = z.union([
  z.number().int('Posizione non valida').min(0, 'La posizione non può essere negativa'),
  z
    .string()
    .trim()
    .min(1, 'Posizione non valida')
    .regex(/^\d+$/, 'Posizione non valida')
    .transform((val) => Number(val))
    .refine(
      (n) => Number.isSafeInteger(n) && n >= 0,
      'Posizione non valida'
    ),
]);

const reorderCategoriesSchema = z.object({
  items: z
    .array(
      z.object({
        id: strictPositiveIntSchema,
        position: strictNonNegativeIntSchema,
      })
    )
    .min(1, 'È necessario fornire almeno una categoria da riordinare')
    .max(200, 'Troppe categorie in una singola richiesta')
    .refine(
      (items) => {
        const seen = new Set<number>();
        for (const item of items) {
          if (seen.has(item.id)) return false;
          seen.add(item.id);
        }
        return true;
      },
      {
        message: 'ID categoria duplicati nella richiesta',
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

    const parsed = reorderCategoriesSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsed.error.issues[0]?.message ||
            'Dati di ordinamento non validi',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const { items } = parsed.data;

    await prisma.$transaction(
      items.map((item) =>
        prisma.category.update({
          where: { id: item.id },
          data: { position: item.position },
        })
      )
    );

    revalidatePath('/menu');
    revalidatePath('/admin/categories');
    revalidatePath('/admin/menu');

    return NextResponse.json(
      {
        success: true,
        message: 'Ordinamento categorie aggiornato',
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Una o più categorie non esistono' },
        { status: 404, headers: noStoreHeaders }
      );
    }
    console.error('Errore PUT /api/categories/reorder:', error);
    return NextResponse.json(
      { success: false, error: 'Errore interno' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}