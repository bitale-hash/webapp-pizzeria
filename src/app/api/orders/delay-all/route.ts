//api/orders/delay-all/route.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

const delayAllOrdersSchema = z.object({
  minutes: z.coerce
    .number()
    .int('I minuti devono essere un numero intero')
    .min(1, 'Inserisci almeno 1 minuto')
    .max(240, 'Il ritardo massimo consentito è di 240 minuti')
    .optional()
    .default(15),
});

function addMinutesToTimeString(timeStr: string, minutesToAdd: number): string | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(timeStr.trim());
  if (!match) return null;

  const hours = Number(match[1]);
  const mins = Number(match[2]);
  const totalMinutes = (hours * 60 + mins + minutesToAdd) % (24 * 60);
  const normalizedMinutes = (totalMinutes + 24 * 60) % (24 * 60);

  const nextHours = String(Math.floor(normalizedMinutes / 60)).padStart(2, '0');
  const nextMins = String(normalizedMinutes % 60).padStart(2, '0');

  return `${nextHours}:${nextMins}`;
}

export async function POST(request: Request) {
  try {
    const { errorResponse } = await requireApiRole(['pizzaiolo', 'admin']);
    if (errorResponse) return errorResponse;

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Corpo della richiesta non valido' },
        { status: 400 }
      );
    }

    const parsed = delayAllOrdersSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Parametri non validi',
        },
        { status: 400 }
      );
    }

    const minutesToAdd = parsed.data.minutes;

    const updatedCount = await prisma.$transaction(async (tx) => {
      const activeOrders = await tx.order.findMany({
        where: {
          status: { notIn: ['ready', 'completed', 'delivering'] },
        },
        select: {
          id: true,
          pickupTime: true,
        },
      });

      for (const order of activeOrders) {
        let newPickupTime = order.pickupTime;

        if (typeof newPickupTime === 'string' && newPickupTime.trim() !== '' && newPickupTime !== 'ASAP') {
          const computedTime = addMinutesToTimeString(newPickupTime, minutesToAdd);
          if (computedTime) {
            newPickupTime = computedTime;
          }
        }

        await tx.order.update({
          where: { id: order.id },
          data: { pickupTime: newPickupTime },
        });
      }

      return activeOrders.length;
    });

    return NextResponse.json({
      success: true,
      message: `Tutti gli ${updatedCount} ordini attivi sono stati posticipati di ${minutesToAdd} minuti.`,
    });
  } catch (error) {
    console.error('❌ ERRORE POST /api/orders/delay-all:', error);
    return NextResponse.json(
      { success: false, error: 'Impossibile posticipare gli ordini' },
      { status: 500 }
    );
  }
}