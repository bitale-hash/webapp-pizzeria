// src/app/api/product-discounts/[id]/route.ts
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

const discountIdSchema = z
  .string()
  .trim()
  .min(1, 'ID non valido')
  .max(128, 'ID non valido')
  .refine(
    (val) => !val.includes('/') && !val.includes('\\') && !val.includes('..'),
    'ID non valido'
  );

const patchDiscountSchema = z
  .object({
    isActive: z.boolean().optional(),
    name: z
      .string()
      .trim()
      .min(1, 'Il nome dello sconto non può essere vuoto')
      .max(150, 'Il nome dello sconto è troppo lungo')
      .optional(),
  })
  .refine((data) => data.isActive !== undefined || data.name !== undefined, {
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

function revalidateDiscountPaths() {
  revalidatePath('/admin/product-discounts');
  revalidatePath('/admin/menu');
  revalidatePath('/menu');
  revalidatePath('/');
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const parsedId = discountIdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedId.error.issues[0]?.message || 'ID non valido',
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

    const parsedBody = patchDiscountSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedBody.error.issues[0]?.message || 'Dati non validi',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const updateData: { isActive?: boolean; name?: string } = {};
    if (parsedBody.data.isActive !== undefined) {
      updateData.isActive = parsedBody.data.isActive;
    }
    if (parsedBody.data.name !== undefined) {
      updateData.name = parsedBody.data.name;
    }

    const updated = await prisma.productDiscount.update({
      where: { id: parsedId.data },
      data: updateData,
    });

    revalidateDiscountPaths();

    return NextResponse.json(
      {
        success: true,
        data: { ...updated, id: String(updated.id) },
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Sconto non trovato' },
        { status: 404, headers: noStoreHeaders }
      );
    }
    if (code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Conflitto sui dati dello sconto' },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error('Errore PATCH /api/product-discounts/[id]:', error);
    return NextResponse.json(
      { success: false, error: "Errore nell'aggiornamento dello sconto" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const parsedId = discountIdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedId.error.issues[0]?.message || 'ID non valido',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    await prisma.productDiscount.delete({
      where: { id: parsedId.data },
    });

    revalidateDiscountPaths();

    return NextResponse.json({ success: true }, { headers: noStoreHeaders });
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Sconto non trovato' },
        { status: 404, headers: noStoreHeaders }
      );
    }
    if (code === 'P2003') {
      return NextResponse.json(
        {
          success: false,
          error:
            'Impossibile eliminare lo sconto: esistono riferimenti collegati',
        },
        { status: 409, headers: noStoreHeaders }
      );
    }
    console.error('Errore DELETE /api/product-discounts/[id]:', error);
    return NextResponse.json(
      { success: false, error: "Errore nell'eliminazione dello sconto" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}