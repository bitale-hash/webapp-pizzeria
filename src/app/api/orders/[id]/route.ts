// api/orders/[id]/route.ts
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

const DEFAULT_POINTS_PER_EURO = 10;

const orderIdSchema = z
  .string()
  .trim()
  .min(1, 'ID ordine non valido')
  .max(128, 'ID ordine non valido')
  .refine(
    (val) => !val.includes('/') && !val.includes('\\') && !val.includes('..'),
    'ID ordine non valido'
  );

const patchOrderSchema = z
  .object({
    status: z
      .string()
      .trim()
      .min(1, 'Stato ordine non valido')
      .max(50, 'Stato ordine non valido')
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Nessun campo valido da aggiornare',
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

function revalidateOrderPaths() {
  revalidatePath('/admin/orders');
  revalidatePath('/cucina');
  revalidatePath('/ordini');
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole([
      'admin',
      'gestore',
      'cameriere',
      'pizzaiolo',
    ]);
    if (errorResponse) return errorResponse;

    const resolvedParams = await params;
    const parsedId = orderIdSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedId.error.issues[0]?.message || 'ID ordine non valido',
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

    const parsedBody = patchOrderSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedBody.error.issues[0]?.message || 'Dati ordine non validi',
        },
        { status: 400, headers: noStoreHeaders }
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

      const orderOwner = existingOrder.userId
        ? await tx.user.findUnique({
            where: { id: existingOrder.userId },
            select: { id: true, role: true },
          })
        : null;

      const isCustomerOrder = orderOwner?.role === 'cliente';
      const willBeCompleted = status === 'completed';
      const shouldAwardPoints =
        willBeCompleted &&
        !existingOrder.pointsAwarded &&
        isCustomerOrder &&
        Boolean(orderOwner);

      let pointsEarned = 0;

      if (shouldAwardPoints && orderOwner) {
        const settingRecord = await tx.setting.findUnique({
          where: { key: 'points_per_euro' },
        });
        const parsedRate = settingRecord ? Number(settingRecord.value) : NaN;
        const pointsPerEuro =
          Number.isFinite(parsedRate) && parsedRate >= 0
            ? parsedRate
            : DEFAULT_POINTS_PER_EURO;

        const numericPrice = Number(existingOrder.totalPrice);
        pointsEarned =
          Number.isFinite(numericPrice) && numericPrice > 0
            ? Math.max(0, Math.floor(numericPrice * pointsPerEuro))
            : 0;

        await tx.user.update({
          where: { id: orderOwner.id },
          data: {
            ...(pointsEarned > 0
              ? { points: { increment: pointsEarned } }
              : {}),
            lastOrderAt: new Date(),
          },
        });
      } else if (willBeCompleted && isCustomerOrder && orderOwner) {
        await tx.user.update({
          where: { id: orderOwner.id },
          data: { lastOrderAt: new Date() },
        });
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
        { status: 404, headers: noStoreHeaders }
      );
    }

    revalidateOrderPaths();

    return NextResponse.json(
      {
        success: true,
        order: result.order,
        pointsEarned: result.pointsEarned,
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    if (getPrismaErrorCode(error) === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Ordine non trovato' },
        { status: 404, headers: noStoreHeaders }
      );
    }
    console.error('❌ ERRORE PATCH /api/orders/[id]:', error);
    return NextResponse.json(
      { success: false, error: "Impossibile aggiornare l'ordine" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const resolvedParams = await params;
    const parsedId = orderIdSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedId.error.issues[0]?.message || 'ID ordine non valido',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    await prisma.order.delete({
      where: { id: parsedId.data },
    });

    revalidateOrderPaths();

    return NextResponse.json(
      {
        success: true,
        message: 'Ordine eliminato con successo',
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Ordine non trovato' },
        { status: 404, headers: noStoreHeaders }
      );
    }
    if (code === 'P2003') {
      return NextResponse.json(
        {
          success: false,
          error:
            "Impossibile eliminare l'ordine: esistono riferimenti collegati",
        },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error('❌ ERRORE DELETE /api/orders/[id]:', error);
    return NextResponse.json(
      { success: false, error: "Impossibile eliminare l'ordine" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}