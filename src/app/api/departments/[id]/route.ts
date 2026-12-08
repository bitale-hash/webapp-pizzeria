//api/departments/[id]/route
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

export const dynamic = 'force-dynamic';

const departmentIdSchema = z.union([
  z.number().int('ID reparto non valido').positive('ID reparto non valido'),
  z
    .string()
    .trim()
    .min(1, 'ID reparto non valido')
    .regex(/^\d+$/, 'ID reparto non valido')
    .transform((val) => Number(val))
    .refine(
      (n) => Number.isSafeInteger(n) && n > 0,
      'ID reparto non valido'
    ),
]);

const nullableNonNegativeIntSchema = z
  .union([
    z
      .number()
      .int('Il valore deve essere un numero intero')
      .min(0, 'Il valore non può essere negativo')
      .max(100000, 'Valore fuori limite'),
    z
      .string()
      .trim()
      .regex(/^\d+$/, 'Il valore deve essere un numero intero non negativo')
      .transform((val) => Number(val))
      .refine(
        (n) => Number.isSafeInteger(n) && n >= 0 && n <= 100000,
        'Valore fuori limite'
      ),
    z.literal(''),
    z.null(),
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

function revalidateDepartmentPaths() {
  revalidatePath('/admin/departments');
  revalidatePath('/admin/gestione-avanzata');
  revalidatePath('/admin/categories');
}

// PUT: Modifica un reparto esistente (solo Admin)
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const resolvedParams = await params;
    const parsedId = departmentIdSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsedId.error.issues[0]?.message || 'ID reparto non valido',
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

    const parsedBody = updateDepartmentSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsedBody.error.issues[0]?.message || 'Dati reparto non validi',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const { name, maxCapacity, cycleTimeMinutes, fixedTimeMinutes } =
      parsedBody.data;
    const dataToUpdate: Record<string, unknown> = {};

    if (name !== undefined) dataToUpdate.name = name;
    if (maxCapacity !== undefined) dataToUpdate.maxCapacity = maxCapacity;
    if (cycleTimeMinutes !== undefined)
      dataToUpdate.cycleTimeMinutes = cycleTimeMinutes;
    if (fixedTimeMinutes !== undefined)
      dataToUpdate.fixedTimeMinutes = fixedTimeMinutes;

    if (Object.keys(dataToUpdate).length === 0) {
      return NextResponse.json(
        { success: false, error: 'Nessun dato da aggiornare' },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const updatedDepartment = await prisma.productionDepartment.update({
      where: { id: parsedId.data },
      data: dataToUpdate,
    });

    revalidateDepartmentPaths();

    return NextResponse.json(
      { success: true, data: updatedDepartment },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Reparto non trovato' },
        { status: 404, headers: noStoreHeaders }
      );
    }
    if (code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Esiste già un reparto con questo nome' },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error('Errore PUT /api/departments/[id]:', error);
    return NextResponse.json(
      { success: false, error: 'Errore aggiornamento reparto' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

// DELETE: Elimina un reparto (solo Admin)
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const resolvedParams = await params;
    const parsedId = departmentIdSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsedId.error.issues[0]?.message || 'ID reparto non valido',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    await prisma.productionDepartment.delete({
      where: { id: parsedId.data },
    });

    revalidateDepartmentPaths();

    return NextResponse.json(
      { success: true },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Reparto non trovato' },
        { status: 404, headers: noStoreHeaders }
      );
    }
    if (code === 'P2003') {
      return NextResponse.json(
        {
          success: false,
          error:
            'Impossibile eliminare il reparto: ci sono categorie o elementi collegati',
        },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error('Errore DELETE /api/departments/[id]:', error);
    return NextResponse.json(
      { success: false, error: 'Errore eliminazione reparto' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}