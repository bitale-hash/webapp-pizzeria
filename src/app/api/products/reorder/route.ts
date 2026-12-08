//api/products/reorder/route
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

const strictPositiveIntSchema = z.union([
  z
    .number()
    .int('ID prodotto non valido')
    .positive('ID prodotto non valido'),
  z
    .string()
    .trim()
    .min(1, 'ID prodotto non valido')
    .regex(/^\d+$/, 'ID prodotto non valido')
    .transform((val) => Number(val))
    .refine(
      (n) => Number.isSafeInteger(n) && n > 0,
      'ID prodotto non valido'
    ),
]);

const strictPositionSchema = z.union([
  z
    .number()
    .int('Posizione non valida')
    .min(0, 'La posizione non può essere negativa')
    .max(100000, 'Posizione fuori limite'),
  z
    .string()
    .trim()
    .min(1, 'Posizione non valida')
    .regex(/^\d+$/, 'Posizione non valida')
    .transform((val) => Number(val))
    .refine(
      (n) => Number.isSafeInteger(n) && n >= 0 && n <= 100000,
      'Posizione fuori limite'
    ),
]);

const reorderItemSchema = z.object({
  id: strictPositiveIntSchema,
  position: strictPositionSchema,
});

const reorderProductsSchema = z
  .object({
    items: z
      .array(reorderItemSchema)
      .min(1, 'È necessario fornire almeno un elemento da ordinare')
      .max(1000, 'Troppi elementi da ordinare'),
  })
  .superRefine((data, ctx) => {
    const seenIds = new Set<number>();
    for (const item of data.items) {
      if (seenIds.has(item.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['items'],
          message: `ID prodotto duplicato nell'ordinamento: ${item.id}`,
        });
        break;
      }
      seenIds.add(item.id);
    }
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

function revalidateMenuPaths() {
  revalidatePath('/admin/menu');
  revalidatePath('/admin/products');
  revalidatePath('/menu');
  revalidatePath('/');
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

    const parsed = reorderProductsSchema.safeParse(rawBody);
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
        prisma.product.update({
          where: { id: item.id },
          data: { position: item.position },
        })
      )
    );

    revalidateMenuPaths();

    return NextResponse.json(
      {
        success: true,
        message: 'Ordinamento prodotti aggiornato con successo',
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2025') {
      return NextResponse.json(
        {
          success: false,
          error: 'Uno o più prodotti non sono stati trovati',
        },
        { status: 404, headers: noStoreHeaders }
      );
    }
    if (code === 'P2003') {
      return NextResponse.json(
        {
          success: false,
          error:
            'Impossibile aggiornare l’ordinamento per vincoli collegati',
        },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error('Errore durante il salvataggio dell ordinamento:', error);
    return NextResponse.json(
      { success: false, error: 'Errore interno del server' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}