// api/orders/route.ts
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { getSessionUserId, requireApiRole } from '../../../lib/auth';

const orderCreatorRoleSchema = z
  .enum(['client', 'gestore', 'cameriere'])
  .optional();

function strictNumberSchema(
  minVal: number,
  maxVal: number,
  integerOnly = false
) {
  return z.union([
    z
      .number()
      .finite('Valore numerico non valido')
      .refine(
        (n) => (!integerOnly || Number.isInteger(n)) && n >= minVal && n <= maxVal,
        'Valore numerico fuori limite'
      ),
    z
      .string()
      .trim()
      .min(1, 'Valore numerico non valido')
      .regex(
        integerOnly ? /^\d+$/ : /^\d+(\.\d+)?$/,
        'Valore numerico non valido'
      )
      .transform((val) => Number(val))
      .refine(
        (n) =>
          Number.isFinite(n) &&
          (!integerOnly || Number.isSafeInteger(n)) &&
          n >= minVal &&
          n <= maxVal,
        'Valore numerico fuori limite'
      ),
  ]);
}

const nullableStrictIntSchema = (minVal: number, maxVal: number) =>
  strictNumberSchema(minVal, maxVal, true).nullable().optional();

const orderItemInputSchema = z.object({
  productId: nullableStrictIntSchema(1, 2147483647),
  categoryId: nullableStrictIntSchema(1, 2147483647),
  category_id: nullableStrictIntSchema(1, 2147483647),
  quantity: strictNumberSchema(1, 500, true).optional().default(1),
  quantityPaid: strictNumberSchema(0, 500, false).nullable().optional(),
  price: strictNumberSchema(0, 100000, false).optional(),
  extras: z.array(z.unknown()).optional(),
  selectedIngredients: z.array(z.string()).optional(),
  notes: z.string().max(500).nullable().optional(),
});

const orderMetaSchema = z
  .object({
    orderType: z.enum(['counter', 'table', 'delivery']).optional(),
    tableNumber: nullableStrictIntSchema(1, 10000),
    deliveryAddress: z.string().trim().max(300).nullable().optional(),
    covers: nullableStrictIntSchema(1, 100),
    couponCode: z.string().trim().max(64).nullable().optional(),
    role: orderCreatorRoleSchema,
  })
  .optional();

const createOrderSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1, 'ID ordine obbligatorio')
    .max(128)
    .refine(
      (val) => !val.includes('/') && !val.includes('\\') && !val.includes('..'),
      'ID ordine non valido'
    ),
  customerName: z
    .string()
    .trim()
    .min(1, 'Nome cliente obbligatorio')
    .max(150),
  totalPrice: strictNumberSchema(0, 100000, false).optional(),
  pickupTime: z
    .string()
    .trim()
    .min(1, 'Orario di ritiro obbligatorio')
    .max(50),
  status: z.string().trim().min(1).max(50).optional().default('pending'),
  items: z
    .array(orderItemInputSchema)
    .min(1, 'Inserisci almeno un articolo nell’ordine'),
  orderType: z.enum(['counter', 'table', 'delivery']).optional(),
  tableNumber: nullableStrictIntSchema(1, 10000),
  deliveryAddress: z.string().trim().max(300).nullable().optional(),
  covers: nullableStrictIntSchema(1, 100),
  couponCode: z.string().trim().max(64).nullable().optional(),
  role: orderCreatorRoleSchema,
  orderMeta: orderMetaSchema,
});

type DayScheduleConfig = {
  isClosed?: boolean;
  hasLunch?: boolean;
  lunchOpen?: string;
  lunchClose?: string;
  hasDinner?: boolean;
  dinnerOpen?: string;
  dinnerClose?: string;
};

type OrderItemWithRelations = {
  id: number | string;
  productId: number | null;
  categoryId: number | null;
  quantity: number;
  quantityPaid: number;
  unitPrice: unknown;
  selectedExtras: string | null;
  selectedExtrasIds: string | null;
  notes: string | null;
  product?: {
    name?: string | null;
    categoryId?: number | null;
    departmentId?: number | null;
    category?: {
      departmentId?: number | null;
    } | null;
  } | null;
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

function getRomeDateAndScheduleInfo(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  const weekday =
    parts.find((p) => p.type === 'weekday')?.value.toLowerCase() ?? '';
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);

  return {
    dateStr: `${year}-${month}-${day}`,
    dayKey: `schedule_${weekday}`,
    currentMinutes: hour * 60 + minute,
  };
}

function parseHhMmToMinutes(hhmm?: string | null): number | null {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function isWithinWindow(
  nowMin: number,
  openStr?: string | null,
  closeStr?: string | null
): boolean {
  const openMin = parseHhMmToMinutes(openStr);
  const closeMin = parseHhMmToMinutes(closeStr);
  if (openMin === null || closeMin === null) return false;
  if (closeMin >= openMin) {
    return nowMin >= openMin && nowMin <= closeMin;
  }
  return nowMin >= openMin || nowMin <= closeMin;
}

function isDayOpenAtAll(cfg: DayScheduleConfig | null): boolean {
  if (!cfg || cfg.isClosed) return false;
  const validLunch =
    Boolean(cfg.hasLunch) &&
    parseHhMmToMinutes(cfg.lunchOpen) !== null &&
    parseHhMmToMinutes(cfg.lunchClose) !== null;
  const validDinner =
    Boolean(cfg.hasDinner) &&
    parseHhMmToMinutes(cfg.dinnerOpen) !== null &&
    parseHhMmToMinutes(cfg.dinnerClose) !== null;
  return validLunch || validDinner;
}

function isScheduleOpenAtMinutes(
  cfg: DayScheduleConfig | null,
  minutes: number
): boolean {
  if (!cfg || cfg.isClosed) return false;
  const lunchOpen =
    Boolean(cfg.hasLunch) &&
    isWithinWindow(minutes, cfg.lunchOpen, cfg.lunchClose);
  const dinnerOpen =
    Boolean(cfg.hasDinner) &&
    isWithinWindow(minutes, cfg.dinnerOpen, cfg.dinnerClose);
  return lunchOpen || dinnerOpen;
}

export async function GET() {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole([
      'admin',
      'gestore',
      'pizzaiolo',
      'cameriere',
      'corriere',
    ]);
    if (errorResponse) return errorResponse;

    const ordersFromDb = await prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        items: {
          include: {
            product: {
              include: {
                category: {
                  include: {
                    productionDepartment: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const orders = ordersFromDb.map((order) => ({
      ...order,
      totalPrice: Number(order.totalPrice),
      discountApplied: Number(order.discountApplied ?? 0),
      items: (order.items as OrderItemWithRelations[]).map((i) => {
        const productName =
          i.product?.name || (i.notes === 'Coperto' ? 'Coperto' : 'Prodotto');
        const departmentId =
          i.product?.category?.departmentId || i.product?.departmentId || null;
        const categoryId = i.categoryId || i.product?.categoryId || null;

        const cleanedExtras = i.selectedExtras
          ? i.selectedExtras
              .replace(/⚠️/g, '')
              .replace(/,\s*,/g, ',')
              .trim()
          : '';
        const extras = cleanedExtras ? ` (Extra: ${cleanedExtras})` : '';
        const notes =
          i.notes && i.notes !== 'Coperto' ? ` [Note: ${i.notes}]` : '';

        const extraIds = i.selectedExtrasIds
          ? i.selectedExtrasIds
              .split(',')
              .map((idStr: string) => Number(idStr.trim()))
              .filter(Boolean)
          : [];

        return {
          id: i.id,
          productId: i.productId,
          categoryId,
          departmentId,
          quantity: i.quantity,
          quantityPaid: i.quantityPaid,
          unitPrice: Number(i.unitPrice || 0),
          name: productName,
          extras: cleanedExtras,
          extrasIds: extraIds,
          notes: i.notes,
          formatted: `${i.quantity}x ${productName}${extras}${notes}`,
        };
      }),
      time: new Date(order.createdAt).toLocaleTimeString('it-IT', {
        timeZone: 'Europe/Rome',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    }));

    return NextResponse.json(
      { success: true, orders },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    console.error('❌ ERRORE GET /api/orders:', error);
    return NextResponse.json(
      { success: false, error: 'Impossibile caricare gli ordini' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}

export async function POST(request: Request) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    const { errorResponse } = await requireApiRole([
      'cliente',
      'gestore',
      'cameriere',
    ]);
    if (errorResponse) return errorResponse;

    const { dateStr, dayKey } = getRomeDateAndScheduleInfo();
    const exceptionRecord = await prisma.calendar_exception.findUnique({
      where: { date: dateStr },
    });

    let activeSchedule: DayScheduleConfig | null = null;
    if (exceptionRecord) {
      activeSchedule = {
        isClosed: exceptionRecord.isClosed,
        hasLunch: exceptionRecord.hasLunch,
        lunchOpen: exceptionRecord.lunchOpen ?? undefined,
        lunchClose: exceptionRecord.lunchClose ?? undefined,
        hasDinner: exceptionRecord.hasDinner,
        dinnerOpen: exceptionRecord.dinnerOpen ?? undefined,
        dinnerClose: exceptionRecord.dinnerClose ?? undefined,
      };
    } else {
      const scheduleSetting = await prisma.setting.findUnique({
        where: { key: dayKey },
      });
      if (scheduleSetting?.value) {
        try {
          activeSchedule = JSON.parse(
            scheduleSetting.value
          ) as DayScheduleConfig;
        } catch {
          console.warn(
            `Configurazione ${dayKey} non JSON, locale considerato chiuso`
          );
          activeSchedule = null;
        }
      }
    }

    if (!isDayOpenAtAll(activeSchedule)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Il locale è chiuso oggi: non è possibile inviare ordini.',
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

    const parsed = createOrderSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Dati ordine non validi',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const body = parsed.data;
    const pickupMinutes = parseHhMmToMinutes(body.pickupTime);
    if (
      pickupMinutes !== null &&
      !isScheduleOpenAtMinutes(activeSchedule, pickupMinutes)
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "L'orario di ritiro selezionato non rientra negli orari di apertura del locale.",
        },
        { status: 400, headers: noStoreHeaders }
      );
    }

    const rawSessionId = await getSessionUserId();
    const resolvedUserId =
      typeof rawSessionId === 'string' && rawSessionId.trim()
        ? rawSessionId.trim()
        : null;

    const id = body.id;
    const customerName = body.customerName;
    const pickupTime = body.pickupTime;
    const status = body.status || 'pending';
    const items = body.items;

    const resolvedOrderType =
      body.orderType || body.orderMeta?.orderType || 'counter';
    const tableNumber = body.tableNumber ?? body.orderMeta?.tableNumber ?? null;
    const deliveryAddress =
      body.deliveryAddress ?? body.orderMeta?.deliveryAddress ?? null;
    const covers = body.covers ?? body.orderMeta?.covers ?? null;
    const rawCouponCode =
      body.couponCode ?? body.orderMeta?.couponCode ?? null;
    const normalizedCouponCode =
      typeof rawCouponCode === 'string' && rawCouponCode.trim()
        ? rawCouponCode.trim().toUpperCase()
        : null;

    const isWaiterOrder =
      customerName.includes('(Cameriere)') ||
      body.role === 'cameriere' ||
      body.orderMeta?.role === 'cameriere';

    const processedItems = await Promise.all(
      items.map(async (item) => {
        let catId = item.categoryId ?? item.category_id ?? null;
        let dbPrice: number | null = null;

        if (item.productId) {
          const productFromDb = await prisma.product.findUnique({
            where: { id: item.productId },
            select: { categoryId: true, price: true },
          });
          if (productFromDb) {
            if (!catId) catId = productFromDb.categoryId;
              if (productFromDb.price !== null && productFromDb.price !== undefined) {
                const parsedDbPrice = Number(productFromDb.price);
                if (Number.isFinite(parsedDbPrice)) {
                  dbPrice = parsedDbPrice;
                }
              }
          }
        }

        const extraNames =
          (item.extras || [])
            .map((e: unknown) => {
              const name =
                typeof e === 'object' && e !== null && 'name' in e
                  ? (e as { name?: unknown }).name
                  : e;
              return typeof name === 'string'
                ? name.replace(/⚠️/g, '').trim()
                : '';
            })
            .filter(Boolean)
            .join(', ') ||
          (item.selectedIngredients
            ? item.selectedIngredients
                .map((i) => i.replace(/⚠️/g, '').trim())
                .join(', ')
            : null);

        const extraIds = (item.extras || [])
          .map((e: unknown) => {
            if (typeof e === 'object' && e !== null) {
              const rawId =
                'id' in e && (e as { id?: unknown }).id !== undefined
                  ? (e as { id?: unknown }).id
                  : 'ingredientId' in e
                    ? (e as { ingredientId?: unknown }).ingredientId
                    : null;
              return rawId !== null && rawId !== undefined
                ? Number(rawId)
                : null;
            }
            return null;
          })
          .filter(
            (val): val is number =>
              typeof val === 'number' && Number.isFinite(val) && val > 0
          )
          .join(', ');

        const qty = item.quantity || 1;
        const unitPrice =
          dbPrice !== null
            ? dbPrice
            : typeof item.price === 'number' && Number.isFinite(item.price)
              ? item.price
              : 0;

        let qPaid = qty;
        if (item.quantityPaid !== undefined && item.quantityPaid !== null) {
          qPaid = Math.min(qty, Math.max(0, Number(item.quantityPaid)));
        } else if (isWaiterOrder) {
          qPaid = 0;
        }

        return {
          productId: item.productId ?? null,
          categoryId: catId ?? null,
          quantity: qty,
          quantityPaid: qPaid,
          unitPrice:
            Number.isFinite(unitPrice) && unitPrice >= 0 ? unitPrice : 0,
          selectedExtras: extraNames || null,
          selectedExtrasIds: extraIds || null,
          notes: item.notes ?? null,
        };
      })
    );

    const settingsRecord = await prisma.setting.findUnique({
      where: { key: 'order_types_config' },
    });

    let orderConfig = {
      tableServiceFee: 1.5,
      deliveryFee: 2.5,
      minDeliveryOrder: 15.0,
      totalTables: 20,
    };

    if (settingsRecord?.value) {
      try {
        orderConfig = { ...orderConfig, ...JSON.parse(settingsRecord.value) };
      } catch {
        console.warn(
          'Configurazione order_types_config non JSON, uso valori predefiniti'
        );
      }
    }

    let finalTotalPrice = 0;
    let validatedCovers: number | null = null;
    const itemsSubtotal = processedItems.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0
    );

    if (resolvedOrderType === 'table') {
      const tableNum = tableNumber ? Number(tableNumber) : null;
      const maxTables = Number(orderConfig.totalTables) || 20;

      if (!tableNum || tableNum <= 0) {
        return NextResponse.json(
          { success: false, error: 'Numero di tavolo non valido.' },
          { status: 400, headers: noStoreHeaders }
        );
      }

      if (tableNum > maxTables) {
        return NextResponse.json(
          {
            success: false,
            error: `Il tavolo n. ${tableNum} non esiste. (Il locale ha ${maxTables} tavoli totali).`,
          },
          { status: 400, headers: noStoreHeaders }
        );
      }

      validatedCovers = covers ? Number(covers) : 1;
      const tableFee = Number(orderConfig.tableServiceFee) || 0;

      if (tableFee > 0 && validatedCovers > 0) {
        processedItems.push({
          productId: null,
          categoryId: null,
          quantity: validatedCovers,
          quantityPaid: isWaiterOrder ? 0 : validatedCovers,
          unitPrice: tableFee,
          selectedExtras: null,
          selectedExtrasIds: null,
          notes: 'Coperto',
        });
      }

      finalTotalPrice = processedItems.reduce(
        (sum, item) => sum + item.unitPrice * item.quantity,
        0
      );
    } else if (resolvedOrderType === 'delivery') {
      if (!deliveryAddress || deliveryAddress.trim() === '') {
        return NextResponse.json(
          {
            success: false,
            error: "L'indirizzo di consegna è obbligatorio.",
          },
          { status: 400, headers: noStoreHeaders }
        );
      }

      const deliveryFee = Number(orderConfig.deliveryFee) || 0;
      const minDeliveryOrder = Number(orderConfig.minDeliveryOrder) || 0;

      if (itemsSubtotal < minDeliveryOrder) {
        return NextResponse.json(
          {
            success: false,
            error: `Spesa minima non raggiunta. Il minimo per la consegna è € ${minDeliveryOrder.toFixed(2)}`,
          },
          { status: 400, headers: noStoreHeaders }
        );
      }

      finalTotalPrice = itemsSubtotal + deliveryFee;
    } else {
      finalTotalPrice = processedItems.reduce(
        (sum, item) => sum + item.unitPrice * item.quantity,
        0
      );
    }

    const createdResult = await prisma.$transaction(async (tx) => {
      let discountApplied = 0;
      let validCouponId: string | null = null;

      if (normalizedCouponCode) {
        if (!resolvedUserId) {
          return {
            error: 'Devi essere autenticato per applicare un coupon.',
            status: 401 as const,
          };
        }

        const coupon = await tx.userCoupon.findFirst({
          where: {
            code: normalizedCouponCode,
            userId: resolvedUserId,
          },
        });

        if (!coupon) {
          return {
            error: 'Coupon non trovato o non associato al tuo account.',
            status: 400 as const,
          };
        }

        if (coupon.usedAt) {
          return {
            error: 'Questo coupon è già stato utilizzato.',
            status: 400 as const,
          };
        }

        if (
          coupon.expiresAt &&
          new Date(coupon.expiresAt).getTime() <= Date.now()
        ) {
          return {
            error: 'Questo coupon è scaduto.',
            status: 400 as const,
          };
        }

        const minOrderAmount = Number(coupon.minOrderAmount ?? 0);
        if (itemsSubtotal < minOrderAmount) {
          return {
            error: `Spesa minima non raggiunta per il coupon: servono almeno €${minOrderAmount.toFixed(2)}.`,
            status: 400 as const,
          };
        }

        const rawDiscount = Number(coupon.discountAmount ?? 0);
        discountApplied = Number(
          Math.min(
            Math.max(0, finalTotalPrice),
            Math.max(0, rawDiscount)
          ).toFixed(2)
        );
        validCouponId = coupon.id;
      }

      const discountedTotal = Number(
        Math.max(0, finalTotalPrice - discountApplied).toFixed(2)
      );

      const newOrder = await tx.order.create({
        data: {
          id,
          userId: resolvedUserId,
          customerName,
          totalPrice: discountedTotal,
          discountApplied,
          status,
          pickupTime,
          orderType: resolvedOrderType,
          tableNumber: tableNumber ? Number(tableNumber) : null,
          deliveryAddress: deliveryAddress || null,
          covers: validatedCovers,
          items: {
            create: processedItems,
          },
        },
        include: {
          items: {
            include: {
              product: {
                include: { category: true },
              },
            },
          },
        },
      });

      if (validCouponId) {
        await tx.userCoupon.update({
          where: { id: validCouponId },
          data: {
            usedAt: new Date(),
            usedOrderId: String(newOrder.id),
          },
        });
      }

      if (resolvedUserId) {
        await tx.user.updateMany({
          where: { id: resolvedUserId },
          data: { lastOrderAt: new Date() },
        });
      }

      return { order: newOrder };
    });

    if ('error' in createdResult) {
      return NextResponse.json(
        { success: false, error: createdResult.error },
        { status: createdResult.status, headers: noStoreHeaders }
      );
    }

    revalidatePath('/cucina');
    revalidatePath('/admin/orders');
    revalidatePath('/ordini');
    revalidatePath('/profilo');

    return NextResponse.json(
      { success: true, order: createdResult.order },
      { headers: noStoreHeaders }
    );
  } catch (error: unknown) {
    const code = getPrismaErrorCode(error);
    if (code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Esiste già un ordine con questo ID' },
        { status: 409, headers: noStoreHeaders }
      );
    }
    if (code === 'P2003') {
      return NextResponse.json(
        {
          success: false,
          error: 'Prodotto o categoria non validi nell’ordine',
        },
        { status: 400, headers: noStoreHeaders }
      );
    }
    console.error('❌ ERRORE POST /api/orders:', error);
    return NextResponse.json(
      { success: false, error: "Impossibile salvare l'ordine" },
      { status: 500, headers: noStoreHeaders }
    );
  }
}