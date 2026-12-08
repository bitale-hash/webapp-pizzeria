// app/client/my-orders/page.tsx
import { prisma } from '../../../lib/prisma';
import { getSessionUserId } from '../../../../src/lib/auth';
import styles from './MyOrdersPage.module.css';
import OrderCard, {
  type ReorderItemData,
  type ReorderOrderMeta,
} from '../../../components/client/my-orders/OrderCard';
import type { ReorderExtraPayload } from '../../../components/client/my-orders/ReorderButton';
import { isCoverEntry } from '../../../util/coverUtils';

export const dynamic = 'force-dynamic';

interface PrismaProductLite {
  id?: number | string;
  name?: string | null;
  price?: unknown;
}

interface PrismaOrderItemRow {
  id?: string | number;
  productId?: number | string | null;
  product?: PrismaProductLite | null;
  name?: string | null;
  quantity?: unknown;
  unitPrice?: unknown;
  price?: unknown;
  extras?: unknown;
  selectedExtras?: unknown;
  notes?: unknown;
}

interface PrismaOrderRow {
  id: string | number;
  status: string;
  customerName?: string | null;
  pickupTime?: string | null;
  orderType?: string | null;
  tableNumber?: number | string | null;
  deliveryAddress?: string | null;
  covers?: number | string | null;
  totalPrice: unknown;
  createdAt: Date | string;
  items?: PrismaOrderItemRow[] | null;
}

function toSafeNumber(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function roundCurrency(value: unknown): number {
  return Math.round(toSafeNumber(value, 0) * 100) / 100;
}

function parseExtrasList(rawExtras: unknown): ReorderExtraPayload[] {
  if (!rawExtras) return [];

  if (Array.isArray(rawExtras)) {
    return rawExtras
      .map((entry, idx): ReorderExtraPayload | null => {
        if (typeof entry === 'string') {
          const cleanName = entry.replace(/⚠️/g, '').trim();
          return cleanName ? { id: idx + 1, name: cleanName, price: 0 } : null;
        }
        if (entry && typeof entry === 'object') {
          const obj = entry as {
            id?: number | string;
            name?: string;
            title?: string;
            label?: string;
            price?: number | string;
          };
          const label = String(obj.name ?? obj.title ?? obj.label ?? '')
            .replace(/⚠️/g, '')
            .trim();
          if (!label) return null;
          const numericId = Number(obj.id);
          return {
            id: Number.isFinite(numericId) && numericId > 0 ? numericId : idx + 1,
            name: label,
            price: Math.max(0, roundCurrency(obj.price)),
          };
        }
        return null;
      })
      .filter((item): item is ReorderExtraPayload => item !== null);
  }

  if (typeof rawExtras === 'string') {
    const trimmed = rawExtras.replace(/⚠️/g, '').trim();
    if (!trimmed) return [];

    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        return parseExtrasList(parsed);
      } catch {
        // Fallback a stringa separata da virgole
      }
    }

    return trimmed
      .split(',')
      .map((part, idx): ReorderExtraPayload | null => {
        const clean = part.trim();
        return clean ? { id: idx + 1, name: clean, price: 0 } : null;
      })
      .filter((item): item is ReorderExtraPayload => item !== null);
  }

  return [];
}

function normalizeCreatedAt(createdAt: Date | string): string {
  if (createdAt instanceof Date) {
    return Number.isNaN(createdAt.getTime()) ? '' : createdAt.toISOString();
  }
  const parsed = new Date(createdAt);
  return Number.isNaN(parsed.getTime()) ? String(createdAt ?? '') : parsed.toISOString();
}

export default async function MyOrdersPage() {
  const currentUserId = await getSessionUserId();

  if (!currentUserId) {
    return (
      <div className="container">
        <div className={styles.headerFlex}>
          <div>
            <h1 className={styles.title}>📦 I Miei Ordini</h1>
            <p className={styles.subtitle}>
              Visualizza lo storico e lo stato dei tuoi ordini in tempo reale.
            </p>
          </div>
        </div>

        <div className={`${styles.categoryCard} ${styles.emptyCardContainer}`}>
          <p className={styles.cartEmptyText}>
            Devi effettuare l&apos;accesso per visualizzare i tuoi ordini.
          </p>
        </div>
      </div>
    );
  }

  const rawOrders = await prisma.order.findMany({
    where: { userId: currentUserId },
    orderBy: { createdAt: 'desc' },
    include: {
      items: {
        include: {
          product: true,
        },
      },
    },
  });

  const orders = (rawOrders as unknown as PrismaOrderRow[]).map((orderRecord) => {
    const mappedItems: ReorderItemData[] = [];
    let detectedCoversFromItems = 0;
    const rawItems = Array.isArray(orderRecord.items) ? orderRecord.items : [];

    for (const rawItem of rawItems) {
      const productObj =
        rawItem.product && typeof rawItem.product === 'object'
          ? rawItem.product
          : null;

      const productName = String(
        productObj?.name ?? rawItem.name ?? 'Prodotto'
      ).trim();
      const qty = Math.max(1, Math.floor(toSafeNumber(rawItem.quantity, 1) || 1));

      if (
        isCoverEntry({
          name: productName,
          notes: rawItem.notes,
          product: productObj,
        })
      ) {
        detectedCoversFromItems += qty;
        continue;
      }

      const parsedExtras = parseExtrasList(
        rawItem.selectedExtras ?? rawItem.extras
      );
      const extrasText = parsedExtras.map((e) => e.name).join(', ');
      const extrasSuffix = extrasText ? ` (Extra: ${extrasText})` : '';
      const notesStr =
        typeof rawItem.notes === 'string' ? rawItem.notes.trim() : '';
      const notesSuffix = notesStr !== '' ? ` [Note: ${notesStr}]` : '';

      const baseUnitPrice = Math.max(
        0,
        roundCurrency(rawItem.unitPrice ?? productObj?.price ?? rawItem.price ?? 0)
      );
      const extrasUnitPrice = roundCurrency(
        parsedExtras.reduce((sum, ext) => sum + roundCurrency(ext.price), 0)
      );
      const effectiveUnitPrice = roundCurrency(baseUnitPrice + extrasUnitPrice);
      const resolvedProductId =
        toSafeNumber(rawItem.productId ?? productObj?.id ?? rawItem.id, 0) || 0;

      mappedItems.push({
        id: String(rawItem.id ?? mappedItems.length + 1),
        productId: resolvedProductId,
        name: productName,
        quantity: qty,
        price: effectiveUnitPrice,
        unitPrice: effectiveUnitPrice,
        extras: parsedExtras,
        selectedExtras: extrasText,
        notes: notesStr,
        formatted: `${qty}x ${productName}${extrasSuffix}${notesSuffix}`,
      });
    }

    const rawCovers = Math.max(
      0,
      Math.floor(toSafeNumber(orderRecord.covers, 0))
    );
    const finalCovers =
      rawCovers > 0
        ? rawCovers
        : detectedCoversFromItems > 0
          ? detectedCoversFromItems
          : null;

    const rawTableNumber =
      orderRecord.tableNumber !== null && orderRecord.tableNumber !== undefined
        ? String(orderRecord.tableNumber).trim()
        : '';
    const rawDeliveryAddress =
      typeof orderRecord.deliveryAddress === 'string'
        ? orderRecord.deliveryAddress.trim()
        : '';

    let resolvedOrderType = (orderRecord.orderType || '').trim().toLowerCase();
    if (!resolvedOrderType) {
      if (rawDeliveryAddress) resolvedOrderType = 'delivery';
      else if (rawTableNumber) resolvedOrderType = 'table';
      else resolvedOrderType = 'counter';
    }

    const orderMeta: ReorderOrderMeta = {
      orderType: resolvedOrderType,
      tableNumber: rawTableNumber || null,
      deliveryAddress: rawDeliveryAddress || null,
      covers: finalCovers,
    };

    return {
      id: orderRecord.id,
      status: orderRecord.status,
      customerName: orderRecord.customerName ?? undefined,
      pickupTime: orderRecord.pickupTime ?? undefined,
      orderType: resolvedOrderType,
      tableNumber: rawTableNumber || null,
      deliveryAddress: rawDeliveryAddress || null,
      covers: finalCovers,
      orderMeta,
      totalPrice: Math.max(0, roundCurrency(orderRecord.totalPrice)),
      createdAt: normalizeCreatedAt(orderRecord.createdAt),
      items: mappedItems,
    };
  });

  return (
    <div className="container">
      <div className={styles.headerFlex}>
        <div>
          <h1 className={styles.title}>📦 I Miei Ordini</h1>
          <p className={styles.subtitle}>
            Visualizza lo storico e lo stato dei tuoi ordini in tempo reale.
          </p>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className={`${styles.categoryCard} ${styles.emptyCardContainer}`}>
          <p className={styles.cartEmptyText}>
            Non hai ancora effettuato ordini.
          </p>
        </div>
      ) : (
        <div className={styles.categoriesContainer}>
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      )}
    </div>
  );
}