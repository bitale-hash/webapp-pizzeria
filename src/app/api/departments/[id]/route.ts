//api/departments/[id]/route
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

export const dynamic = 'force-dynamic';

const departmentIdSchema = z.coerce
  .number()
  .int('ID reparto non valido')
  .positive('ID reparto non valido');

const nullableNonNegativeIntSchema = z
  .union([
    z.coerce
      .number()
      .int('Il valore deve essere un numero intero')
      .min(0, 'Il valore non può essere negativo')
      .max(100000, 'Valore fuori limite'),
    z.null(),
    z.literal(''),
  ])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return Number(val);
  });

const updateDepartmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Il nome del reparto non può essere vuoto')
    .max(120, 'Il nome del reparto è troppo lungo')
    .optional(),
  maxCapacity: nullableNonNegativeIntSchema,
  cycleTimeMinutes: nullableNonNegativeIntSchema,
  fixedTimeMinutes: nullableNonNegativeIntSchema,
});

// PUT: Modifica un reparto esistente (solo Admin)
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const resolvedParams = await params;
    const parsedId = departmentIdSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        { success: false, error: parsedId.error.issues[0]?.message || 'ID reparto non valido' },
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

    const parsedBody = updateDepartmentSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedBody.error.issues[0]?.message || 'Dati reparto non validi',
        },
        { status: 400 }
      );
    }

    const { name, maxCapacity, cycleTimeMinutes, fixedTimeMinutes } = parsedBody.data;
    const dataToUpdate: Record<string, unknown> = {};

    if (name !== undefined) dataToUpdate.name = name;
    if (maxCapacity !== undefined) dataToUpdate.maxCapacity = maxCapacity;
    if (cycleTimeMinutes !== undefined) dataToUpdate.cycleTimeMinutes = cycleTimeMinutes;
    if (fixedTimeMinutes !== undefined) dataToUpdate.fixedTimeMinutes = fixedTimeMinutes;

    const updatedDepartment = await prisma.productionDepartment.update({
      where: { id: parsedId.data },
      data: dataToUpdate,
    });

    return NextResponse.json({ success: true, data: updatedDepartment });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Reparto non trovato' },
        { status: 404 }
      );
    }
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Esiste già un reparto con questo nome' },
        { status: 409 }
      );
    }
    console.error('Errore PUT /api/departments/[id]:', error);
    return NextResponse.json(
      { success: false, error: 'Errore aggiornamento reparto' },
      { status: 500 }
    );
  }
}

// DELETE: Elimina un reparto (solo Admin)
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const resolvedParams = await params;
    const parsedId = departmentIdSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        { success: false, error: parsedId.error.issues[0]?.message || 'ID reparto non valido' },
        { status: 400 }
      );
    }

    await prisma.productionDepartment.delete({
      where: { id: parsedId.data },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Reparto non trovato' },
        { status: 404 }
      );
    }
    if (error?.code === 'P2003') {
      return NextResponse.json(
        {
          success: false,
          error: 'Impossibile eliminare il reparto: ci sono categorie o elementi collegati',
        },
        { status: 409 }
      );
    }
    console.error('Errore DELETE /api/departments/[id]:', error);
    return NextResponse.json(
      { success: false, error: 'Errore eliminazione reparto' },
      { status: 500 }
    );
  }
}