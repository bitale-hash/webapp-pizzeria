// api/orders/[id]/route.ts
import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';

const DEFAULT_POINTS_PER_EURO = 10;

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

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
      console.log("🟡 PATCH /api/orders/[id] chiamato:", { id, status: body?.status });
      if (!existingOrder) {
        return { notFound: true as const };
      }

      const willBeCompleted = body.status === 'completed';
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

      const updatedOrder = await tx.order.update({
        where: { id },
        data: {
          ...body,
          ...(shouldAwardPoints ? { pointsAwarded: true } : {}),
        },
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
    console.error(`❌ ERRORE PATCH /api/orders:`, error.message || error);
    return NextResponse.json(
      { success: false, error: 'Impossibile aggiornare l\'ordine' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    await prisma.order.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: 'Ordine eliminato con successo' });
  } catch (error: any) {
    console.error(`❌ ERRORE DELETE /api/orders:`, error.message || error);
    return NextResponse.json(
      { success: false, error: 'Impossibile eliminare l\'ordine' },
      { status: 500 }
    );
  }
}