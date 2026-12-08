//src/app/api/product-discounts/route.ts
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { requireApiRole } from '../../../lib/auth';

export const dynamic = 'force-dynamic';

const strictPercentSchema = z.union([
  z
    .number()
    .finite('Dati sconto non validi')
    .min(1, 'Dati sconto non validi')
    .max(90, 'Dati sconto non validi'),
  z
    .string()
    .trim()
    .min(1, 'Dati sconto non validi')
    .regex(/^\d+(\.\d+)?$/, 'Dati sconto non validi')
    .transform((val) => Number(val))
    .refine(
      (n) => Number.isFinite(n) && n >= 1 && n <= 90,
      'Dati sconto non validi'
    ),
]);

const strictDayOfWeekSchema = z.union([
  z.number().int().min(0).max(6),
  z
    .string()
    .trim()
    .regex(/^[0-6]$/)
    .transform((val) => Number(val)),
]);

const createDiscountSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Dati sconto non validi')
      .max(150, 'Il nome dello sconto è troppo lungo'),
    discountPercent: strictPercentSchema,
    targetType: z.enum(['ALL', 'CATEGORY', 'PRODUCT'], {
      message: 'Tipo di destinazione non valido',
    }),
    targetIds: z
      .array(z.union([z.string().trim().min(1), z.number().int().positive().transform(String)]))
      .optional()
      .default([]),
    daysOfWeek: z.array(strictDayOfWeekSchema).optional().default([]),
    validTo: z.string().trim().optional().nullable(),
    bannerText: z.string().trim().max(300).optional().nullable(),
    isActive: z.boolean().optional().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.targetType !== 'ALL' && data.targetIds.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['targetIds'],
        message: 'Seleziona almeno una categoria o un prodotto',
      });
    }
  });

type DiscountRecord = {
  id: number | string;
  name: string;
  discountPercent: number;
  targetType: string;
  targetIds?: unknown;
  daysOfWeek?: unknown;
  validTo?: Date | string | null;
  bannerText?: string | null;
  isActive?: unknown;
};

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

function serializeDiscount(d: DiscountRecord) {
  return {
    id: String(d.id),
    name: d.name,
    discountPercent: d.discountPercent,
    targetType: d.targetType,
    targetIds: Array.isArray(d.targetIds) ? d.targetIds.map(String) : [],
    daysOfWeek: Array.isArray(d.daysOfWeek) ? d.daysOfWeek.map(Number) : [],
    validTo: d.validTo ? new Date(d.validTo).toISOString().slice(0, 10) : null,
    bannerText: d.bannerText ?? null,
    isActive: Boolean(d.isActive),
  };
}

function revalidateDiscountPaths() {
  revalidatePath('/admin/product-discounts');
  revalidatePath('/admin/menu');
  revalidatePath('/menu');
  revalidatePath('/');
}

export async function GET() {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const list = await prisma.productDiscount.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(
      { success: true, data: list.map(serializeDiscount) },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('Errore GET /api/product-discounts:', error);
    return NextResponse.json(
      { success: false, error: 'Errore nel recupero degli sconti' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

export async function POST(request: Request) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const rawBody = await request.json().catch(() => null);
    if (!isPlainRecord(rawBody)) {
      return NextResponse.json(
        { success: false, error: 'Dati sconto non validi' },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const parsed = createDiscountSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Dati sconto non validi',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const {
      name,
      discountPercent,
      targetType,
      targetIds: rawTargetIds,
      daysOfWeek: rawDaysOfWeek,
      validTo: rawValidTo,
      bannerText: rawBannerText,
      isActive,
    } = parsed.data;

    const targetIds =
      targetType === 'ALL' ? [] : Array.from(new Set(rawTargetIds));

    const daysOfWeek = Array.from(new Set(rawDaysOfWeek));

    let validTo: Date | null = null;
    if (rawValidTo && rawValidTo.length > 0) {
      const parsedDate = new Date(rawValidTo);
      if (Number.isNaN(parsedDate.getTime())) {
        return NextResponse.json(
          { success: false, error: 'Data di scadenza non valida' },
          { status: 400, headers: noStoreHeaders }
        );
      }
      validTo = parsedDate;
    }

    const bannerText =
      rawBannerText && rawBannerText.length > 0 ? rawBannerText : null;

    const created = await prisma.productDiscount.create({
      data: {
        name,
        discountPercent: Math.round(discountPercent),
        targetType,
        targetIds,
        daysOfWeek,
        validTo,
        bannerText,
        isActive,
      },
    });

    revalidateDiscountPaths();

    return NextResponse.json(
      { success: true, data: serializeDiscount(created) },
      { status: 201, headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Esiste già uno sconto con questi dati' },
        { status: 409, headers: noStoreHeaders }
      );
    }
    if (code === 'P2003') {
      return NextResponse.json(
        { success: false, error: 'Riferimento non valido nello sconto' },
        { status: 400, headers: noStoreHeaders }
      );
    }
    console.error('Errore POST /api/product-discounts:', error);
    return NextResponse.json(
      { success: false, error: 'Errore nella creazione dello sconto' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}