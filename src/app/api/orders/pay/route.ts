// api/orders/pay/route.ts
import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';

const DEFAULT_POINTS_PER_EURO = 10;

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { orderId, itemsToPay } = body;
    // itemsToPay è un array di oggetti: [{ orderItemId: number, quantityToPay: number }]

    if (!orderId || !itemsToPay || !Array.isArray(itemsToPay)) {
      return NextResponse.json(
        { success: false, error: 'Dati di pagamento non validi.' },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      // Aggiorna la quantità pagata per ciascun articolo specificato
      for (const payment of itemsToPay) {
        const { orderItemId, quantityToPay } = payment;

        const currentItem = await tx.orderItem.findUnique({
          where: { id: Number(orderItemId) },
        });

        if (currentItem) {
          const newQuantityPaid = Math.min(
            currentItem.quantity,
            currentItem.quantityPaid + Number(quantityToPay)
          );

          await tx.orderItem.update({
            where: { id: Number(orderItemId) },
            data: { quantityPaid: newQuantityPaid },
          });
        }
      }

      // Controlla se l'intero ordine è stato saldato
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });

      if (!order) {
        return { notFound: true as const };
      }

      const isFullyPaid = order.items.every((item) => item.quantityPaid >= item.quantity);
      let pointsEarned = 0;

      if (isFullyPaid) {
        const shouldAwardPoints = !order.pointsAwarded && Boolean(order.userId);

        if (shouldAwardPoints && order.userId) {
          const settingRecord = await tx.setting.findUnique({
            where: { key: 'points_per_euro' },
          });
          const pointsPerEuro = settingRecord
            ? Math.max(0, Number(settingRecord.value) || DEFAULT_POINTS_PER_EURO)
            : DEFAULT_POINTS_PER_EURO;

          pointsEarned = Math.floor(Number(order.totalPrice) * pointsPerEuro);

          if (pointsEarned > 0) {
            await tx.user.update({
              where: { id: order.userId },
              data: {
                points: { increment: pointsEarned },
                lastOrderAt: new Date(),
              },
            });
          }
        }

        await tx.order.update({
          where: { id: orderId },
          data: {
            status: 'completed',
            ...(shouldAwardPoints ? { pointsAwarded: true } : {}),
          },
        });
      }

      return { notFound: false as const, isFullyPaid, pointsEarned };
    });

    if (result.notFound) {
      return NextResponse.json(
        { success: false, error: 'Ordine non trovato.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      isFullyPaid: result.isFullyPaid,
      pointsEarned: result.pointsEarned,
      message: 'Pagamento parziale registrato con successo!',
    });
  } catch (error: any) {
    console.error('❌ ERRORE PATCH /api/orders/pay:', error);
    return NextResponse.json(
      { success: false, error: 'Errore durante la registrazione del pagamento.' },
      { status: 500 }
    );
  }
}