//api/stats/ingredient-consumption/route.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../../lib/prisma';
import { requireApiRole } from '../../../../lib/auth';

export const dynamic = 'force-dynamic';

const periodSchema = z
  .enum(['1month', '3months', '6months', 'year'])
  .optional()
  .default('1month');

type RawConsumptionRow = {
  ingredient_id: number | string;
  ingredient_name: string;
  totale_grammi_consumati: number | string | bigint | null;
  price_per_kg: number | string | null;
};

export async function GET(request: Request) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole(['admin', 'gestore']);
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

    const rawConsumptions = await prisma.$queryRaw<RawConsumptionRow[]>`
      WITH all_consumptions AS (
        -- 1. Ingredienti BASE
        SELECT 
          pi.ingredient_id,
          i.name AS ingredient_name,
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

        -- 2. Ingredienti EXTRA
        SELECT 
          i.id AS ingredient_id,
          i.name AS ingredient_name,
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
        ingredient_name,
        SUM(consumed_grams) AS totale_grammi_consumati,
        price_per_kg
      FROM all_consumptions
      GROUP BY ingredient_id, ingredient_name, price_per_kg
      ORDER BY ingredient_name ASC
    `;

    const consumptions = rawConsumptions.map((row) => ({
      ingredient_id: Number(row.ingredient_id),
      ingredient_name: row.ingredient_name,
      totale_grammi_consumati: Number(row.totale_grammi_consumati ?? 0),
      price_per_kg: Number(row.price_per_kg ?? 0),
    }));

    return NextResponse.json(
      {
        success: true,
        consumptions,
      },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('Errore API ingredient-consumption:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Errore nel recupero del consumo ingredienti',
      },
      { status: 500, headers: noStoreHeaders }
    );
  }
}