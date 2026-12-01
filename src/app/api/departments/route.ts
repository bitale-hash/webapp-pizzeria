//api/departments/route.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { requireApiRole } from '../../../lib/auth';

export const dynamic = 'force-dynamic';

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

// GET: Recupera tutti i reparti di produzione con le relative categorie associate
export async function GET() {
  try {
    const departments = await prisma.productionDepartment.findMany({
      include: {
        categories: true,
      },
      orderBy: { id: 'asc' },
    });
    return NextResponse.json({ success: true, data: departments });
  } catch (error) {
    console.error('Errore GET /api/departments:', error);
    return NextResponse.json(
      { success: false, error: 'Errore recupero reparti' },
      { status: 500 }
    );
  }
}

// POST: Crea un nuovo reparto di produzione (Max 2 reparti di produzione consentiti, solo Admin)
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

    const parsed = createDepartmentSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Dati reparto non validi',
        },
        { status: 400 }
      );
    }

    const { name, maxCapacity, cycleTimeMinutes, fixedTimeMinutes } = parsed.data;

    // Se non ha un tempo fisso (fixedTimeMinutes === null), verifichiamo il limite di 2 reparti di produzione
    if (fixedTimeMinutes === null) {
      const existingProductionDeptsCount = await prisma.productionDepartment.count({
        where: {
          fixedTimeMinutes: null,
        },
      });

      if (existingProductionDeptsCount >= 2) {
        return NextResponse.json(
          {
            success: false,
            error:
              'Limite raggiunto: puoi configurare un massimo di 2 reparti di produzione.',
          },
          { status: 400 }
        );
      }
    }

    const newDepartment = await prisma.productionDepartment.create({
      data: {
        name,
        maxCapacity,
        cycleTimeMinutes,
        fixedTimeMinutes,
      },
    });

    return NextResponse.json({ success: true, data: newDepartment }, { status: 201 });
  } catch (error: any) {
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Esiste già un reparto con questo nome' },
        { status: 409 }
      );
    }
    console.error('Errore POST /api/departments:', error);
    return NextResponse.json(
      { success: false, error: 'Errore creazione reparto' },
      { status: 500 }
    );
  }
}