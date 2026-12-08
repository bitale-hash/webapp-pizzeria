//api/settings/route.ts
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { requireApiRole } from '../../../lib/auth';

export const dynamic = 'force-dynamic';

const FORBIDDEN_SETTING_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

const settingValueSchema = z.union([
  z.string().max(10000, 'Valore impostazione troppo lungo'),
  z.number().finite('Valore numerico non valido'),
  z.boolean(),
]);

const settingKeySchema = z
  .string()
  .trim()
  .min(1, 'Chiave impostazione non valida')
  .max(120, 'Chiave impostazione troppo lunga')
  .refine(
    (key) => !FORBIDDEN_SETTING_KEYS.has(key) && !key.includes('/') && !key.includes('..'),
    'Chiave impostazione non valida'
  );

const settingsPayloadSchema = z
  .record(settingKeySchema, settingValueSchema)
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Nessuna impostazione da aggiornare',
  })
  .superRefine((data, ctx) => {
    for (const [key, value] of Object.entries(data)) {
      if (key.startsWith('schedule_') && typeof value === 'string') {
        try {
          const parsed: unknown = JSON.parse(value);
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Configurazione oraria non valida per ${key}`,
              path: [key],
            });
          }
        } catch {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `JSON non valido per ${key}`,
            path: [key],
          });
        }
      }
    }
  });

function getPrismaErrorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

// GET: Recupera tutte le impostazioni
export async function GET() {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const settingsList = await prisma.setting.findMany();

    const settingsMap: Record<string, string> = {};
    for (const item of settingsList) {
      if (!FORBIDDEN_SETTING_KEYS.has(item.key)) {
        settingsMap[item.key] = item.value;
      }
    }

    return NextResponse.json(
      { success: true, settings: settingsMap },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('Errore lettura impostazioni:', error);
    return NextResponse.json(
      { success: false, error: 'Errore lettura' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

// POST: Salva o aggiorna le impostazioni
export async function POST(request: Request) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return NextResponse.json(
        { success: false, error: 'Corpo della richiesta non valido' },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const parsed = settingsPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error:
            parsed.error.issues[0]?.message || 'Dati impostazioni non validi',
        },
        { status: 400, headers: noStoreHeaders }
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
    revalidatePath('/admin/calendar');
    revalidatePath('/menu');
    revalidatePath('/ordini');

    return NextResponse.json(
      {
        success: true,
        message: 'Impostazioni aggiornate con successo',
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Conflitto su una chiave impostazione' },
        { status: 409, headers: noStoreHeaders }
      );
    }
    if (code === 'P2003') {
      return NextResponse.json(
        { success: false, error: 'Vincolo non valido sulle impostazioni' },
        { status: 400, headers: noStoreHeaders }
      );
    }
    console.error('Errore salvataggio impostazioni:', error);
    return NextResponse.json(
      { success: false, error: 'Errore salvataggio' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}