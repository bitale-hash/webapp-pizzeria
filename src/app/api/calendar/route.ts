// api/calendar/route.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { revalidatePath } from 'next/cache';
import { requireApiRole } from '../../../lib/auth';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const nullableTimeSchema = z
  .string()
  .nullable()
  .optional()
  .transform((val) => {
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  .refine((val) => val === null || timeRegex.test(val), {
    message: 'Formato orario non valido (usa HH:MM)',
  });

const calendarExceptionSchema = z
  .object({
    date: z
      .string()
      .trim()
      .regex(dateRegex, 'La data deve essere nel formato YYYY-MM-DD')
      .refine((val) => {
        const [y, m, d] = val.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        return (
          dt.getUTCFullYear() === y &&
          dt.getUTCMonth() === m - 1 &&
          dt.getUTCDate() === d
        );
      }, 'Data non valida'),
    isClosed: z.boolean().default(false),
    hasLunch: z.boolean().default(false),
    lunchOpen: nullableTimeSchema,
    lunchClose: nullableTimeSchema,
    hasDinner: z.boolean().default(false),
    dinnerOpen: nullableTimeSchema,
    dinnerClose: nullableTimeSchema,
    reason: z
      .string()
      .trim()
      .max(300, 'Motivo troppo lungo')
      .nullable()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
  })
  .refine(
    (data) => {
      if (data.isClosed) return true;
      if (data.hasLunch && data.lunchOpen && data.lunchClose) {
        return data.lunchOpen < data.lunchClose;
      }
      return true;
    },
    {
      message:
        'L’orario di apertura del pranzo deve precedere quello di chiusura',
      path: ['lunchClose'],
    }
  )
  .refine(
    (data) => {
      if (data.isClosed) return true;
      if (data.hasDinner && data.dinnerOpen && data.dinnerClose) {
        // Se la chiusura è oltre mezzanotte (es. "01:00" <= "20:00"), è consentita per pub/locali notturni
        if (data.dinnerClose <= '06:00' && data.dinnerOpen >= '17:00') {
          return true;
        }
        return data.dinnerOpen < data.dinnerClose;
      }
      return true;
    },
    {
      message:
        'L’orario di apertura della cena deve precedere quello di chiusura',
      path: ['dinnerClose'],
    }
  );

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function getRomeDateString(date = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

// GET: Recupera le eccezioni da oggi in poi (fuso Europe/Rome)
export async function GET() {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const today = getRomeDateString();

    const exceptions = await prisma.calendar_exception.findMany({
      where: { date: { gte: today } },
      orderBy: { date: 'asc' },
    });

    return NextResponse.json(
      { success: true, exceptions },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('Errore lettura calendario:', error);
    return NextResponse.json(
      { success: false, error: 'Errore lettura' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

// POST: Imposta un'eccezione con relativi turni e orari (solo Admin)
export async function POST(request: Request) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const rawBody = await request.json().catch(() => null);
    if (!isPlainRecord(rawBody)) {
      return NextResponse.json(
        { success: false, error: 'Corpo della richiesta non valido' },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const parsed = calendarExceptionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsed.error.issues[0]?.message || 'Dati calendario non validi',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const {
      date,
      isClosed,
      hasLunch,
      lunchOpen,
      lunchClose,
      hasDinner,
      dinnerOpen,
      dinnerClose,
      reason,
    } = parsed.data;

    const normalizedData = {
      isClosed,
      hasLunch: isClosed ? false : hasLunch,
      lunchOpen: isClosed || !hasLunch ? null : lunchOpen,
      lunchClose: isClosed || !hasLunch ? null : lunchClose,
      hasDinner: isClosed ? false : hasDinner,
      dinnerOpen: isClosed || !hasDinner ? null : dinnerOpen,
      dinnerClose: isClosed || !hasDinner ? null : dinnerClose,
      reason,
    };

    const exception = await prisma.calendar_exception.upsert({
      where: { date },
      update: normalizedData,
      create: {
        date,
        ...normalizedData,
      },
    });

    revalidatePath('/admin/calendar');
    revalidatePath('/admin/gestione-avanzata');

    return NextResponse.json(
      {
        success: true,
        exception,
        message: 'Calendario aggiornato con successo',
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('Errore salvataggio eccezione:', error);
    return NextResponse.json(
      { success: false, error: 'Errore salvataggio' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}