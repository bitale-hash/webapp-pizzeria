//api/products/reorder/route
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

const reorderItemSchema = z.object({
  id: z.coerce
    .number()
    .int('ID prodotto non valido')
    .positive('ID prodotto non valido'),
  position: z.coerce
    .number()
    .int('Posizione non valida')
    .min(0, 'La posizione non può essere negativa')
    .max(100000, 'Posizione fuori limite'),
});

const reorderProductsSchema = z.object({
  items: z
    .array(reorderItemSchema)
    .min(1, 'È necessario fornire almeno un elemento da ordinare')
    .max(1000, 'Troppi elementi da ordinare'),
});

export async function PUT(request: Request) {
  try {
    const { errorResponse } = await requireApiRole(['cliente']);
    if (errorResponse) return errorResponse;

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Corpo della richiesta non valido' },
        { status: 400 }
      );
    }

    const parsed = reorderProductsSchema.safeParse(rawBody);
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
        prisma.product.update({
          where: { id: item.id },
          data: { position: item.position } as any,
        })
      )
    );

    return NextResponse.json({
      success: true,
      message: 'Ordinamento prodotti aggiornato con successo',
    });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Uno o più prodotti non sono stati trovati' },
        { status: 404 }
      );
    }
    if (error?.code === 'P2003') {
      return NextResponse.json(
        { success: false, error: 'Impossibile aggiornare l’ordinamento per vincoli collegati' },
        { status: 409 }
      );
    }
    console.error('Errore durante il salvataggio dell ordinamento:', error);
    return NextResponse.json(
      { success: false, error: 'Errore interno del server' },
      { status: 500 }
    );
  }
}