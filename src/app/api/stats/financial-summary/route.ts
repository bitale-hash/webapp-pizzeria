//api/stats/financial-summary/route.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

export const dynamic = 'force-dynamic';

const periodSchema = z
  .enum(['1month', '3months', '6months', 'year'])
  .optional()
  .default('1month');

type ConsumptionRow = {
  ingredient_id: number | string;
  totale_grammi_consumati: number | string | null;
  price_per_kg: number | string | null;
};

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

    // Data odierna reale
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

    // 1. Considera SOLO gli ordini con status 'completed'
    const orders = await prisma.order.findMany({
      where: {
        createdAt: { gte: startDate },
        status: 'completed',
      },
      select: {
        totalPrice: true,
      },
    });

    const totalRevenue = Number(
      orders
        .reduce((acc, order) => acc + Number(order.totalPrice || 0), 0)
        .toFixed(2)
    );
    const totalOrders = orders.length;

    // 2. Query raw per i consumi basata solo sugli ordini 'completed'
    const consumptionResults = await prisma.$queryRaw<ConsumptionRow[]>`
      WITH all_consumptions AS (
        -- A. Ingredienti BASE
        SELECT 
          pi.ingredient_id,
          (ci.quantity * oi.quantity) AS consumed_grams,
          i.price_per_kg
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        JOIN products p ON oi.product_id = p.id
        JOIN product_Ingredients pi ON oi.product_id = pi.product_id
        JOIN category_ingredients ci ON p.category_id = ci.category_id AND pi.ingredient_id = ci.ingredient_id
        JOIN ingredients i ON pi.ingredient_id = i.id
        WHERE o.status = 'completed' AND o.created_at >= ${startDate}

        UNION ALL

        -- B. Ingredienti EXTRA
        SELECT 
          i.id AS ingredient_id,
          (ci.quantity * oi.quantity) AS consumed_grams,
          i.price_per_kg
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        JOIN products p ON oi.product_id = p.id
        CROSS JOIN LATERAL unnest(string_to_array(oi.selected_extras, ',')) AS extra_name
        JOIN ingredients i ON TRIM(LOWER(i.name)) = TRIM(LOWER(extra_name))
        JOIN category_ingredients ci ON p.category_id = ci.category_id AND i.id = ci.ingredient_id
        WHERE o.status = 'completed' 
          AND o.created_at >= ${startDate}
          AND oi.selected_extras IS NOT NULL 
          AND TRIM(oi.selected_extras) != ''
      )
      SELECT 
        ingredient_id,
        SUM(consumed_grams) AS totale_grammi_consumati,
        price_per_kg
      FROM all_consumptions
      GROUP BY ingredient_id, price_per_kg
    `;

    let totalEstimatedCost = 0;
    for (const row of consumptionResults) {
      const grams = Number(row.totale_grammi_consumati || 0);
      const pricePerKg = Number(row.price_per_kg || 0);
      const cost = (grams / 1000.0) * pricePerKg;
      totalEstimatedCost += cost;
    }

    totalEstimatedCost = Number(totalEstimatedCost.toFixed(2));
    const netProfit = Number((totalRevenue - totalEstimatedCost).toFixed(2));

    return NextResponse.json(
      {
        success: true,
        summary: {
          totalRevenue,
          totalEstimatedCost,
          netProfit,
          totalOrders,
        },
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('Errore API financial summary:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Errore nel calcolo del riepilogo finanziario',
      },
      { status: 500, headers: noStoreHeaders }
    );
  }
}