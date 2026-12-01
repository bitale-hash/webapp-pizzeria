//api/ingredients/[id]/route.ts

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';

const ingredientIdSchema = z.coerce
  .number()
  .int('ID ingrediente non valido')
  .positive('ID ingrediente non valido');

const updateIngredientSchema = z.object({
  inStock: z.boolean().optional(),
  pricePerKg: z.coerce
    .number()
    .finite('Prezzo al kg non valido')
    .min(0, 'Il prezzo al kg non può essere negativo')
    .max(100000, 'Prezzo al kg fuori limite')
    .optional(),
});

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const parsedId = ingredientIdSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        { success: false, error: parsedId.error.issues[0]?.message || 'ID ingrediente non valido' },
        { status: 400 }
      );
    }

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Corpo della richiesta non valido' },
        { status: 400 }
      );
    }

    const parsedBody = updateIngredientSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsedBody.error.issues[0]?.message || 'Dati ingrediente non validi',
        },
        { status: 400 }
      );
    }

    const { inStock, pricePerKg } = parsedBody.data;
    const updateData: { inStock?: boolean; pricePerKg?: number } = {};

    if (inStock !== undefined) {
      updateData.inStock = inStock;
    }

    if (pricePerKg !== undefined) {
      updateData.pricePerKg = pricePerKg;
    }

    const updatedIngredient = await prisma.ingredient.update({
      where: { id: parsedId.data },
      data: updateData,
    });

    return NextResponse.json({ success: true, ingredient: updatedIngredient });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Ingrediente non trovato' },
        { status: 404 }
      );
    }
    console.error('Errore dettagliato PUT ingredienti:', error);
    return NextResponse.json(
      { success: false, error: 'Errore aggiornamento ingrediente' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const parsedId = ingredientIdSchema.safeParse(resolvedParams.id);
    if (!parsedId.success) {
      return NextResponse.json(
        { success: false, error: parsedId.error.issues[0]?.message || 'ID ingrediente non valido' },
        { status: 400 }
      );
    }

    const id = parsedId.data;

    // 1. Troviamo tutte le associazioni nella tabella di giunzione per capire quali prodotti sono coinvolti
    const productIngredients = await prisma.productIngredient.findMany({
      where: { ingredientId: id },
      select: { productId: true },
    });

    const productIdsToDelete = Array.from(
      new Set(productIngredients.map((pi) => pi.productId))
    );

    // 2. Eseguiamo una transazione per pulire prima i prodotti dipendenti e poi l'ingrediente
    await prisma.$transaction(async (tx) => {
      await tx.productIngredient.deleteMany({
        where: { ingredientId: id },
      });

      if (productIdsToDelete.length > 0) {
        await tx.product.deleteMany({
          where: { id: { in: productIdsToDelete } },
        });
      }

      await tx.ingredient.delete({
        where: { id },
      });
    });

    return NextResponse.json({
      success: true,
      message: 'Ingrediente e prodotti correlati eliminati con successo',
    });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Ingrediente non trovato' },
        { status: 404 }
      );
    }
    if (error?.code === 'P2003') {
      return NextResponse.json(
        {
          success: false,
          error: 'Impossibile eliminare l’ingrediente: esistono riferimenti non eliminabili',
        },
        { status: 409 }
      );
    }
    console.error("Errore durante l'eliminazione dell'ingrediente:", error);
    return NextResponse.json(
      { success: false, error: "Errore durante l'eliminazione dell'ingrediente" },
      { status: 500 }
    );
  }
}