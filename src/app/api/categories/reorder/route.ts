//api/categories/reorder/route.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

const reorderCategoriesSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.coerce.number().int('ID categoria non valido').positive('ID categoria non valido'),
        position: z.coerce
          .number()
          .int('Posizione non valida')
          .min(0, 'La posizione non può essere negativa'),
      })
    )
    .min(1, 'È necessario fornire almeno una categoria da riordinare')
    .max(200, 'Troppe categorie in una singola richiesta'),
});

export async function PUT(request: Request) {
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

    const parsed = reorderCategoriesSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Dati di ordinamento non validi',
        },
        { status: 400 }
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

    return NextResponse.json({
      success: true,
      message: 'Ordinamento categorie aggiornato',
    });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Una o più categorie non esistono' },
        { status: 404 }
      );
    }
    console.error('Errore PUT /api/categories/reorder:', error);
    return NextResponse.json(
      { success: false, error: 'Errore interno' },
      { status: 500 }
    );
  }
}