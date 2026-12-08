//api/menu/route
import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/prisma';
import { requireApiRole } from '../../../lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole([
      'cliente',
      'cameriere',
      'gestore',
      'admin',
    ]);
    if (errorResponse) return errorResponse;

    const categories = await prisma.category.findMany({
      orderBy: { id: 'asc' },
      include: {
        products: {
          orderBy: { id: 'asc' },
          include: {
            ingredients: {
              include: {
                ingredient: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json(
      { success: true, data: categories },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('Errore GET /api/menu:', error);
    return NextResponse.json(
      { success: false, error: 'Errore nel caricamento del menù' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}