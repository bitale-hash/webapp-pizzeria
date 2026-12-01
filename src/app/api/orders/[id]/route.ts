// api/orders/[id]/route.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

const DEFAULT_POINTS_PER_EURO = 10;

const orderIdSchema = z
  .string()
  .trim()
  .min(1, 'ID ordine non valido')
  .max(128, 'ID ordine non valido');

const patchOrderSchema = z
  .object({
    status: z.string().trim().min(1, 'Stato ordine non valido').max(50).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Nessun campo valido da aggiornare',
  });

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { errorResponse } = await requireApiRole([
      'admin',
      'gestore',
      'cameriere',
      'pizzaiolo'
    ]);
    if (errorResponse) return errorResponse;

    const resolvedParams = await params;
    const parsedId = orderIdSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        { success: false, error: parsedId.error.issues[0]?.message || 'ID ordine non valido' },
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

    const parsedBody = patchOrderSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedBody.error.issues[0]?.message || 'Dati ordine non validi',
        },
        { status: 400 }
      );
    }

    const id = parsedId.data;
    const { status } = parsedBody.data;

    const result = await prisma.$transaction(async (tx) => {
      const existingOrder = await tx.order.findUnique({
        where: { id },
        select: {
          id: true,
          userId: true,
          status: true,
          totalPrice: true,
          pointsAwarded: true,
        },
      });

      if (!existingOrder) {
        return { notFound: true as const };
      }

      const willBeCompleted = status === 'completed';
      const shouldAwardPoints =
        willBeCompleted &&
        !existingOrder.pointsAwarded &&
        Boolean(existingOrder.userId);

      let pointsEarned = 0;

      if (shouldAwardPoints && existingOrder.userId) {
        const settingRecord = await tx.setting.findUnique({
          where: { key: 'points_per_euro' },
        });
        const pointsPerEuro = settingRecord
          ? Math.max(0, Number(settingRecord.value) || DEFAULT_POINTS_PER_EURO)
          : DEFAULT_POINTS_PER_EURO;

        pointsEarned = Math.floor(Number(existingOrder.totalPrice) * pointsPerEuro);

        if (pointsEarned > 0) {
          await tx.user.update({
            where: { id: existingOrder.userId },
            data: {
              points: { increment: pointsEarned },
              lastOrderAt: new Date(),
            },
          });
        }
      }

      const updateData: Record<string, unknown> = {};
      if (status !== undefined) {
        updateData.status = status;
      }
      if (shouldAwardPoints) {
        updateData.pointsAwarded = true;
      }

      const updatedOrder = await tx.order.update({
        where: { id },
        data: updateData,
      });

      return { notFound: false as const, order: updatedOrder, pointsEarned };
    });

    if (result.notFound) {
      return NextResponse.json(
        { success: false, error: 'Ordine non trovato' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      order: result.order,
      pointsEarned: result.pointsEarned,
    });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Ordine non trovato' },
        { status: 404 }
      );
    }
    console.error('❌ ERRORE PATCH /api/orders/[id]:', error);
    return NextResponse.json(
      { success: false, error: "Impossibile aggiornare l'ordine" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const resolvedParams = await params;
    const parsedId = orderIdSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        { success: false, error: parsedId.error.issues[0]?.message || 'ID ordine non valido' },
        { status: 400 }
      );
    }

    await prisma.order.delete({
      where: { id: parsedId.data },
    });

    return NextResponse.json({
      success: true,
      message: 'Ordine eliminato con successo',
    });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Ordine non trovato' },
        { status: 404 }
      );
    }
    if (error?.code === 'P2003') {
      return NextResponse.json(
        {
          success: false,
          error: "Impossibile eliminare l'ordine: esistono riferimenti collegati",
        },
        { status: 409 }
      );
    }
    console.error('❌ ERRORE DELETE /api/orders/[id]:', error);
    return NextResponse.json(
      { success: false, error: "Impossibile eliminare l'ordine" },
      { status: 500 }
    );
  }
}