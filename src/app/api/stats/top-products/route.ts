//api/stats/top-products/route.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

export const dynamic = 'force-dynamic';

const periodSchema = z
  .enum(['1month', '3months', '6months', 'year'])
  .optional()
  .default('1month');

export async function GET(request: Request) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['admin']);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const rawPeriod = searchParams.get('period') ?? undefined;
    const parsedPeriod = periodSchema.safeParse(rawPeriod);

    if (!parsedPeriod.success) {
      return NextResponse.json(
        { success: false, error: 'Periodo non valido' },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const period = parsedPeriod.data;
    const now = new Date();
    const romeDateStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Rome',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);

    const [y, m, d] = romeDateStr.split('-').map(Number);
    const startDate = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));

    if (period === '1month') {
      startDate.setUTCMonth(startDate.getUTCMonth() - 1);
    } else if (period === '3months') {
      startDate.setUTCMonth(startDate.getUTCMonth() - 3);
    } else if (period === '6months') {
      startDate.setUTCMonth(startDate.getUTCMonth() - 6);
    } else if (period === 'year') {
      startDate.setUTCFullYear(startDate.getUTCFullYear() - 1);
    }

    const orderItems = await prisma.orderItem.findMany({
      where: {
        order: {
          createdAt: {
            gte: startDate,
          },
          status: 'completed',
        },
      },
      select: {
        productId: true,
        quantity: true,
        unitPrice: true,
      },
    });

    const productStats: Record<
      number,
      { productId: number; totalSold: number; totalRevenue: number }
    > = {};

    for (const item of orderItems) {
      const pId = item.productId;
      const qty = Number(item.quantity ?? 0);
      const price = Number(item.unitPrice ?? 0);

      if (typeof pId === 'number' && pId > 0) {
        if (!productStats[pId]) {
          productStats[pId] = {
            productId: pId,
            totalSold: 0,
            totalRevenue: 0,
          };
        }
        productStats[pId].totalSold += qty;
        productStats[pId].totalRevenue += qty * price;
      }
    }

    const sortedProducts = Object.values(productStats).sort(
      (a, b) => b.totalSold - a.totalSold
    );

    const topFive = sortedProducts.slice(0, 5);
    const productIds = topFive.map((p) => p.productId);

    const productsInfo =
      productIds.length > 0
        ? await prisma.product.findMany({
            where: { id: { in: productIds } },
            select: { id: true, name: true },
          })
        : [];

    const productsMap = new Map(productsInfo.map((p) => [p.id, p.name]));

    const result = topFive.map((item) => ({
      id: item.productId,
      name: productsMap.get(item.productId) || `Prodotto #${item.productId}`,
      totalSold: item.totalSold,
      totalRevenue: Number(item.totalRevenue.toFixed(2)),
    }));

    return NextResponse.json(
      { success: true, products: result },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('Errore API top products:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Errore nel recupero dei prodotti più venduti',
      },
      { status: 500, headers: noStoreHeaders }
    );
  }
}