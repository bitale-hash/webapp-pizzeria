//api/categories/[id]/route
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

const idSchema = z.coerce
  .number()
  .int('ID categoria non valido')
  .positive('ID categoria non valido');

const updateCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Il nome della categoria non può essere vuoto')
    .max(100, 'Il nome della categoria è troppo lungo')
    .optional(),
  hasIngredients: z.boolean().optional(),
  departmentId: z
    .union([
      z.coerce.number().int().positive(),
      z.null(),
    ])
    .optional(),
});

const createSlug = (text: string) => {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-');
};

// PUT: Aggiorna una categoria esistente (solo Admin)
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const resolvedParams = await params;
    const parsedId = idSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        { success: false, error: parsedId.error.issues[0]?.message || 'ID non valido' },
        { status: 400 }
      );
    }

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Corpo della richiesta non valido' },
        { status: 400 }
      );
    }

    const parsedBody = updateCategorySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedBody.error.issues[0]?.message || 'Dati categoria non validi',
        },
        { status: 400 }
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

    const updatedCategory = await prisma.category.update({
      where: { id: parsedId.data },
      data: dataToUpdate,
    });

    return NextResponse.json({ success: true, data: updatedCategory });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Categoria non trovata' },
        { status: 404 }
      );
    }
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
    console.error('Errore PUT /api/categories/[id]:', error);
    return NextResponse.json(
      { success: false, error: 'Errore aggiornamento categoria' },
      { status: 500 }
    );
  }
}

// DELETE: Elimina una categoria (solo Admin)
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const resolvedParams = await params;
    const parsedId = idSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        { success: false, error: parsedId.error.issues[0]?.message || 'ID non valido' },
        { status: 400 }
      );
    }

    await prisma.category.delete({
      where: { id: parsedId.data },
    });

    return NextResponse.json({
      success: true,
      message: 'Categoria eliminata con successo',
    });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Categoria non trovata' },
        { status: 404 }
      );
    }
    if (error?.code === 'P2003') {
      return NextResponse.json(
        {
          success: false,
          error: 'Impossibile eliminare la categoria: ci sono elementi collegati',
        },
        { status: 409 }
      );
    }
    console.error('Errore DELETE /api/categories/[id]:', error);
    return NextResponse.json(
      { success: false, error: 'Errore eliminazione categoria' },
      { status: 500 }
    );
  }
}