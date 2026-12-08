//api/categories/[id]/route
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

const idSchema = z.coerce
  .number()
  .int('ID categoria non valido')
  .positive('ID categoria non valido');

const departmentIdSchema = z
  .union([
    z.number().int('ID reparto non valido').positive('ID reparto non valido'),
    z
      .string()
      .trim()
      .min(1)
      .regex(/^\d+$/, 'ID reparto non valido')
      .transform((val) => Number(val))
      .refine((n) => Number.isSafeInteger(n) && n > 0, 'ID reparto non valido'),
    z.null(),
  ])
  .optional();

const updateCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Il nome della categoria non può essere vuoto')
    .max(100, 'Il nome della categoria è troppo lungo')
    .optional(),
  hasIngredients: z.boolean().optional(),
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

function createSlug(text: string): string {
  const slug = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug || 'categoria';
}

function revalidateCategoryPaths() {
  revalidatePath('/menu');
  revalidatePath('/admin/categories');
  revalidatePath('/admin/menu');
}

// PUT: Aggiorna una categoria esistente (solo Admin)
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const resolvedParams = await params;
    const parsedId = idSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedId.error.issues[0]?.message || 'ID non valido',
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

    const parsedBody = updateCategorySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsedBody.error.issues[0]?.message ||
            'Dati categoria non validi',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const { name, hasIngredients, departmentId } = parsedBody.data;
    const dataToUpdate: Record<string, unknown> = {};

    if (typeof hasIngredients === 'boolean') {
      dataToUpdate.hasIngredients = hasIngredients;
    }

    if (departmentId !== undefined) {
      dataToUpdate.departmentId = departmentId;
    }

    if (name !== undefined) {
      dataToUpdate.name = name;
      dataToUpdate.slug = createSlug(name);
    }

    if (Object.keys(dataToUpdate).length === 0) {
      return NextResponse.json(
        { success: false, error: 'Nessun dato da aggiornare' },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const updatedCategory = await prisma.category.update({
      where: { id: parsedId.data },
      data: dataToUpdate,
    });

    revalidateCategoryPaths();

    return NextResponse.json(
      { success: true, data: updatedCategory },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Categoria non trovata' },
        { status: 404, headers: noStoreHeaders }
      );
    }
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
    console.error('Errore PUT /api/categories/[id]:', error);
    return NextResponse.json(
      { success: false, error: 'Errore aggiornamento categoria' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

// DELETE: Elimina una categoria (solo Admin)
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const resolvedParams = await params;
    const parsedId = idSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedId.error.issues[0]?.message || 'ID non valido',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    await prisma.category.delete({
      where: { id: parsedId.data },
    });

    revalidateCategoryPaths();

    return NextResponse.json(
      {
        success: true,
        message: 'Categoria eliminata con successo',
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Categoria non trovata' },
        { status: 404, headers: noStoreHeaders }
      );
    }
    if (code === 'P2003') {
      return NextResponse.json(
        {
          success: false,
          error:
            'Impossibile eliminare la categoria: ci sono elementi collegati',
        },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error('Errore DELETE /api/categories/[id]:', error);
    return NextResponse.json(
      { success: false, error: 'Errore eliminazione categoria' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}