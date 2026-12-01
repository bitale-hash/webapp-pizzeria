// api/orders/pay/route.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

const DEFAULT_POINTS_PER_EURO = 10;

const paymentItemSchema = z.object({
  orderItemId: z.coerce
    .number()
    .int('ID riga ordine non valido')
    .positive('ID riga ordine non valido'),
  quantityToPay: z.coerce
    .number()
    .finite('Quantità da pagare non valida')
    .min(0, 'La quantità da pagare non può essere negativa')
    .max(10000, 'Quantità fuori limite'),
});

const payOrderSchema = z.object({
  orderId: z
    .string()
    .trim()
    .min(1, 'Dati di pagamento non validi.')
    .max(128, 'ID ordine non valido'),
  itemsToPay: z
    .array(paymentItemSchema)
    .min(1, 'Dati di pagamento non validi.')
    .max(200, 'Troppi elementi nel pagamento'),
});

export async function PATCH(request: Request) {
  try {
    const { errorResponse } = await requireApiRole(['gestore', 'admin']);
    if (errorResponse) return errorResponse;

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Dati di pagamento non validi.' },
        { status: 400 }
      );
    }

    const parsed = payOrderSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Dati di pagamento non validi.',
        },
        { status: 400 }
      );
    }

    const { orderId, itemsToPay } = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      const existingOrder = await tx.order.findUnique({
        where: { id: orderId },
        select: { id: true },
      });

      if (!existingOrder) {
        return { notFound: true as const };
      }

      // Aggiorna la quantità pagata per ciascun articolo appartenente all'ordine
      for (const payment of itemsToPay) {
        const currentItem = await tx.orderItem.findFirst({
          where: {
            id: payment.orderItemId,
            orderId,
          },
        });

        if (currentItem) {
          const newQuantityPaid = Math.min(
            currentItem.quantity,
            currentItem.quantityPaid + payment.quantityToPay
          );

          await tx.orderItem.update({
            where: { id: currentItem.id },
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

      const isFullyPaid =
        order.items.length > 0 &&
        order.items.every((item) => item.quantityPaid >= item.quantity);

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
      message: result.isFullyPaid
        ? 'Ordine saldato e completato con successo!'
        : 'Pagamento parziale registrato con successo!',
    });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Ordine o articolo non trovato.' },
        { status: 404 }
      );
    }
    if (error?.code === 'P2003') {
      return NextResponse.json(
        { success: false, error: 'Vincolo di integrità sui dati di pagamento.' },
        { status: 409 }
      );
    }
    console.error('❌ ERRORE PATCH /api/orders/pay:', error);
    return NextResponse.json(
      { success: false, error: 'Errore durante la registrazione del pagamento.' },
      { status: 500 }
    );
  }
}