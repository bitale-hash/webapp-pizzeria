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
  .trim()
  .regex(timeRegex, 'Formato orario non valido (usa HH:MM)')
  .nullable()
  .optional()
  .transform((val) => val || null);

const calendarExceptionSchema = z.object({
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
});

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
  try {
    const today = getRomeDateString();

    const exceptions = await prisma.calendar_exception.findMany({
      where: { date: { gte: today } },
      orderBy: { date: 'asc' },
    });

    return NextResponse.json({ success: true, exceptions });
  } catch (error) {
    console.error('Errore lettura calendario:', error);
    return NextResponse.json({ success: false, error: 'Errore lettura' }, { status: 500 });
  }
}

// POST: Imposta un'eccezione con relativi turni e orari (solo Admin)
export async function POST(request: Request) {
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

    const parsed = calendarExceptionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Dati calendario non validi',
        },
        { status: 400 }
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

    return NextResponse.json({
      success: true,
      exception,
      message: 'Calendario aggiornato con successo',
    });
  } catch (error) {
    console.error('Errore salvataggio eccezione:', error);
    return NextResponse.json(
      { success: false, error: 'Errore salvataggio' },
      { status: 500 }
    );
  }
}