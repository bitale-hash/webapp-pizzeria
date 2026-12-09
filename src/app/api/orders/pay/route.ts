// api/orders/pay/route.ts 
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

const DEFAULT_POINTS_PER_EURO = 10;

const strictPositiveIntSchema = z.union([
  z
    .number()
    .int('ID riga ordine non valido')
    .positive('ID riga ordine non valido'),
  z
    .string()
    .trim()
    .min(1, 'ID riga ordine non valido')
    .regex(/^\d+$/, 'ID riga ordine non valido')
    .transform((val) => Number(val))
    .refine(
      (n) => Number.isSafeInteger(n) && n > 0,
      'ID riga ordine non valido'
    ),
]);

const strictQuantitySchema = z.union([
  z
    .number()
    .finite('Quantità da pagare non valida')
    .min(0, 'La quantità da pagare non può essere negativa')
    .max(10000, 'Quantità fuori limite'),
  z
    .string()
    .trim()
    .min(1, 'Quantità da pagare non valida')
    .regex(/^\d+(\.\d+)?$/, 'Quantità da pagare non valida')
    .transform((val) => Number(val))
    .refine(
      (n) => Number.isFinite(n) && n >= 0 && n <= 10000,
      'Quantità da pagare non valida'
    ),
]);

const paymentItemSchema = z.object({
  orderItemId: strictPositiveIntSchema,
  quantityToPay: strictQuantitySchema,
});

const payOrderSchema = z.object({
  orderId: z
    .string()
    .trim()
    .min(1, 'Dati di pagamento non validi.')
    .max(128, 'ID ordine non valido')
    .refine(
      (val) => !val.includes('/') && !val.includes('\\') && !val.includes('..'),
      'ID ordine non valido'
    ),
  itemsToPay: z
    .array(paymentItemSchema)
    .min(1, 'Dati di pagamento non validi.')
    .max(200, 'Troppi elementi nel pagamento'),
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

export async function PATCH(request: Request) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['gestore', 'admin']);
    if (errorResponse) return errorResponse;

    const rawBody = await request.json().catch(() => null);
    if (!isPlainRecord(rawBody)) {
      return NextResponse.json(
        { success: false, error: 'Dati di pagamento non validi.' },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const parsed = payOrderSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsed.error.issues[0]?.message || 'Dati di pagamento non validi.',
        },
        { status: 400, headers: noStoreHeaders }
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
        const orderOwner = order.userId
          ? await tx.user.findUnique({
              where: { id: order.userId },
              select: { id: true, role: true },
            })
          : null;

        const isCustomerOrder = orderOwner?.role === 'cliente';
        const shouldAwardPoints =
          !order.pointsAwarded && isCustomerOrder && Boolean(orderOwner);

        if (shouldAwardPoints && orderOwner) {
          const settingRecord = await tx.setting.findUnique({
            where: { key: 'points_per_euro' },
          });
          const parsedRate = settingRecord ? Number(settingRecord.value) : NaN;
          const pointsPerEuro =
            Number.isFinite(parsedRate) && parsedRate >= 0
              ? parsedRate
              : DEFAULT_POINTS_PER_EURO;

          const numericPrice = Number(order.totalPrice);
          pointsEarned =
            Number.isFinite(numericPrice) && numericPrice > 0
              ? Math.max(0, Math.floor(numericPrice * pointsPerEuro))
              : 0;

          if (pointsEarned > 0) {
            await tx.user.update({
              where: { id: orderOwner.id },
              data: {
                points: { increment: pointsEarned },
                lastOrderAt: new Date(),
              },
            });
          }
        } else if (isCustomerOrder && orderOwner) {
          await tx.user.update({
            where: { id: orderOwner.id },
            data: { lastOrderAt: new Date() },
          });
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
        { status: 404, headers: noStoreHeaders }
      );
    }

    revalidatePath('/admin/orders');
    revalidatePath('/cucina');
    revalidatePath('/ordini');
    revalidatePath('/profilo');

    return NextResponse.json(
      {
        success: true,
        isFullyPaid: result.isFullyPaid,
        pointsEarned: result.pointsEarned,
        message: result.isFullyPaid
          ? 'Ordine saldato e completato con successo!'
          : 'Pagamento parziale registrato con successo!',
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Ordine o articolo non trovato.' },
        { status: 404, headers: noStoreHeaders }
      );
    }
    if (code === 'P2003') {
      return NextResponse.json(
        {
          success: false,
          error: 'Vincolo di integrità sui dati di pagamento.',
        },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error('❌ ERRORE PATCH /api/orders/pay:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Errore durante la registrazione del pagamento.',
      },
      { status: 500, headers: noStoreHeaders }
    );
  }
}