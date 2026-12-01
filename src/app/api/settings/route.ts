//api/settings/route.ts
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { requireApiRole } from '../../../lib/auth';

const settingValueSchema = z.union([
  z.string().max(10000, 'Valore impostazione troppo lungo'),
  z.number().finite('Valore numerico non valido'),
  z.boolean(),
]);

const settingsPayloadSchema = z
  .record(
    z
      .string()
      .trim()
      .min(1, 'Chiave impostazione non valida')
      .max(120, 'Chiave impostazione troppo lunga'),
    settingValueSchema
  )
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Nessuna impostazione da aggiornare',
  });

// GET: Recupera tutte le impostazioni
export async function GET() {
  try {
    const settingsList = await prisma.setting.findMany();

    const settingsMap: Record<string, string> = {};
    for (const item of settingsList) {
      settingsMap[item.key] = item.value;
    }

    return NextResponse.json({ success: true, settings: settingsMap });
  } catch (error) {
    console.error('Errore lettura impostazioni:', error);
    return NextResponse.json(
      { success: false, error: 'Errore lettura' },
      { status: 500 }
    );
  }
}

// POST: Salva o aggiorna le impostazioni
export async function POST(request: Request) {
  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return NextResponse.json(
        { success: false, error: 'Corpo della richiesta non valido' },
        { status: 400 }
      );
    }

    const parsed = settingsPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Dati impostazioni non validi',
        },
        { status: 400 }
      );
    }

    const entries = Object.entries(parsed.data);
    const now = new Date();

    await prisma.$transaction(
      entries.map(([key, value]) => {
        const serializedValue = String(value);
        return prisma.setting.upsert({
          where: { key },
          update: { value: serializedValue, updatedAt: now },
          create: { key, value: serializedValue },
        });
      })
    );

    revalidatePath('/admin/settings');

    return NextResponse.json({
      success: true,
      message: 'Impostazioni aggiornate con successo',
    });
  } catch (error: any) {
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Conflitto su una chiave impostazione' },
        { status: 409 }
      );
    }
    if (error?.code === 'P2003') {
      return NextResponse.json(
        { success: false, error: 'Vincolo non valido sulle impostazioni' },
        { status: 400 }
      );
    }
    console.error('Errore salvataggio impostazioni:', error);
    return NextResponse.json(
      { success: false, error: 'Errore salvataggio' },
      { status: 500 }
    );
  }
}