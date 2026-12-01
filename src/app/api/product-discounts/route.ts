//src/app/api/product-discounts/route.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { requireApiRole } from '../../../lib/auth';

export const dynamic = 'force-dynamic';

const createDiscountSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Dati sconto non validi')
      .max(150, 'Il nome dello sconto è troppo lungo'),
    discountPercent: z.coerce
      .number()
      .finite('Dati sconto non validi')
      .min(1, 'Dati sconto non validi')
      .max(90, 'Dati sconto non validi'),
    targetType: z.enum(['ALL', 'CATEGORY', 'PRODUCT'], {
      message: 'Tipo di destinazione non valido',
    }),
    targetIds: z.array(z.coerce.string().trim().min(1)).optional().default([]),
    daysOfWeek: z
      .array(z.coerce.number().int().min(0).max(6))
      .optional()
      .default([]),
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

function serializeDiscount(d: any) {
  return {
    id: String(d.id),
    name: d.name,
    discountPercent: d.discountPercent,
    targetType: d.targetType,
    targetIds: Array.isArray(d.targetIds) ? d.targetIds : [],
    daysOfWeek: Array.isArray(d.daysOfWeek) ? d.daysOfWeek : [],
    validTo: d.validTo ? new Date(d.validTo).toISOString().slice(0, 10) : null,
    bannerText: d.bannerText ?? null,
    isActive: Boolean(d.isActive),
  };
}

export async function GET() {
  try {
    const list = await prisma.productDiscount.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ success: true, data: list.map(serializeDiscount) });
  } catch (error) {
    console.error('Errore GET /api/product-discounts:', error);
    return NextResponse.json(
      { success: false, error: 'Errore nel recupero degli sconti' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Dati sconto non validi' },
        { status: 400 }
      );
    }

    const parsed = createDiscountSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Dati sconto non validi',
        },
        { status: 400 }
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
    if (rawValidTo) {
      const parsedDate = new Date(rawValidTo);
      if (Number.isNaN(parsedDate.getTime())) {
        return NextResponse.json(
          { success: false, error: 'Data di scadenza non valida' },
          { status: 400 }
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

    return NextResponse.json(
      { success: true, data: serializeDiscount(created) },
      { status: 201 }
    );
  } catch (error: any) {
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Esiste già uno sconto con questi dati' },
        { status: 409 }
      );
    }
    if (error?.code === 'P2003') {
      return NextResponse.json(
        { success: false, error: 'Riferimento non valido nello sconto' },
        { status: 400 }
      );
    }
    console.error('Errore POST /api/product-discounts:', error);
    return NextResponse.json(
      { success: false, error: 'Errore nella creazione dello sconto' },
      { status: 500 }
    );
  }
}