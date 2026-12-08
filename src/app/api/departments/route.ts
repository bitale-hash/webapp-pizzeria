//api/departments/route.ts
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { requireApiRole } from '../../../lib/auth';

export const dynamic = 'force-dynamic';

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
    if (val === undefined || val === null || val === '') return null;
    return Number(val);
  });

const createDepartmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Il nome del reparto è obbligatorio')
    .max(120, 'Il nome del reparto è troppo lungo'),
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

// GET: Recupera tutti i reparti di produzione con le relative categorie associate
export async function GET() {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const departments = await prisma.productionDepartment.findMany({
      include: {
        categories: true,
      },
      orderBy: { id: 'asc' },
    });
    return NextResponse.json(
      { success: true, data: departments },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('Errore GET /api/departments:', error);
    return NextResponse.json(
      { success: false, error: 'Errore recupero reparti' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

// POST: Crea un nuovo reparto di produzione (Max 2 reparti di produzione consentiti, solo Admin)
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

    const parsed = createDepartmentSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsed.error.issues[0]?.message || 'Dati reparto non validi',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const { name, maxCapacity, cycleTimeMinutes, fixedTimeMinutes } =
      parsed.data;

    const createdResult = await prisma.$transaction(async (tx) => {
      if (fixedTimeMinutes === null) {
        const existingProductionDeptsCount =
          await tx.productionDepartment.count({
            where: {
              fixedTimeMinutes: null,
            },
          });

        if (existingProductionDeptsCount >= 2) {
          return {
            limitReached: true as const,
          };
        }
      }

      const newDepartment = await tx.productionDepartment.create({
        data: {
          name,
          maxCapacity,
          cycleTimeMinutes,
          fixedTimeMinutes,
        },
      });

      return {
        limitReached: false as const,
        department: newDepartment,
      };
    });

    if (createdResult.limitReached) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Limite raggiunto: puoi configurare un massimo di 2 reparti di produzione.',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    revalidateDepartmentPaths();

    return NextResponse.json(
      { success: true, data: createdResult.department },
      { status: 201, headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Esiste già un reparto con questo nome' },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error('Errore POST /api/departments:', error);
    return NextResponse.json(
      { success: false, error: 'Errore creazione reparto' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}