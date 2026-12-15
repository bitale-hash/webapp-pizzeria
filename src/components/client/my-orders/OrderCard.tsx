// components/client/my-orders/OrderCard.tsx
'use client';

import React from 'react';
import { useLanguage } from '../../../context/LanguageContext';
import styles from './MyOrders.module.css';
import ReorderButton, {
  type ReorderExtraPayload,
  type ReorderItemPayload,
  type ReorderServiceMeta,
} from './ReorderButton';

export type ReorderExtra = ReorderExtraPayload;
export type ReorderOrderMeta = ReorderServiceMeta;

export interface ReorderItemData extends Omit<ReorderItemPayload, 'extras'> {
  id?: string | number;
  price?: number;
  product?: { id?: number; name?: string | null; price?: unknown } | null;
  extras?: (ReorderExtraPayload | string)[];
  selectedExtras?: string | ReorderExtra[];
  unitPrice?: number;
  formatted?: string;
}

export interface OrderRecord {
  id: string | number;
  createdAt?: string | Date;
  status: string;
  customerName?: string;
  pickupTime?: string;
  orderType?: string | null;
  tableNumber?: number | string | null;
  deliveryAddress?: string | null;
  covers?: number | null;
  orderMeta?: ReorderOrderMeta;
  items?: ReorderItemData[];
  totalPrice?: number;
}

export interface OrderCardProps {
  order: OrderRecord;
}

function toSafeNumber(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function roundCurrency(value: number): number {
  return Math.round(toSafeNumber(value, 0) * 100) / 100;
}

function formatOrderDate(
  createdAt: string | Date | undefined,
  locale: string
): string {
  if (!createdAt) return '';
  const parsed = createdAt instanceof Date ? createdAt : new Date(createdAt);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleString(locale);
}

function extractExtrasList(item: ReorderItemData): ReorderExtra[] {
  const rawList: unknown[] = [];

  if (Array.isArray(item.extras)) {
    rawList.push(...item.extras);
  } else if (Array.isArray(item.selectedExtras)) {
    rawList.push(...item.selectedExtras);
  } else if (
    typeof item.selectedExtras === 'string' &&
    item.selectedExtras.trim() !== ''
  ) {
    rawList.push(...item.selectedExtras.split(','));
  }

  return rawList
    .map((entry, idx): ReorderExtra | null => {
      if (typeof entry === 'string') {
        const clean = entry.replace(/⚠️/g, '').trim();
        return clean ? { id: idx + 1, name: clean, price: 0 } : null;
      }

      if (entry && typeof entry === 'object') {
        const obj = entry as {
          id?: unknown;
          name?: unknown;
          title?: unknown;
          label?: unknown;
          price?: unknown;
        };
        const rawLabel = obj.name ?? obj.title ?? obj.label ?? '';
        const clean = String(rawLabel).replace(/⚠️/g, '').trim();
        if (!clean) return null;

        const parsedId = Number(obj.id);
        return {
          id: Number.isFinite(parsedId) && parsedId > 0 ? parsedId : idx + 1,
          name: clean,
          price: Math.max(0, roundCurrency(toSafeNumber(obj.price, 0))),
        };
      }

      return null;
    })
    .filter((entry): entry is ReorderExtra => entry !== null);
}

export default function OrderCard({ order }: OrderCardProps) {
  const { lang, t, translateDynamic } = useLanguage();

  if (!order) return null;

  const getStatusConfig = (rawStatus: string) => {
    const status = String(rawStatus ?? '').trim().toLowerCase();
    switch (status) {
      case 'pending':
        return {
          label: t('orderStatusPending'),
          badgeClass: styles.statusPending,
        };
      case 'preparing':
        return {
          label: t('orderStatusPreparing'),
          badgeClass: styles.statusPreparing,
        };
      case 'baking':
        return {
          label: t('orderStatusBaking'),
          badgeClass: styles.statusBaking,
        };
      case 'ready':
        return {
          label: t('orderStatusReady'),
          badgeClass: styles.statusReady,
        };
      case 'delivering':
        return {
          label: t('orderStatusDelivering'),
          badgeClass: styles.statusDelivering,
        };
      case 'completed':
        return {
          label: t('orderStatusCompleted'),
          badgeClass: styles.statusCompleted,
        };
      default:
        return {
          label: rawStatus?.trim() || t('orderStatusUnknown'),
          badgeClass: styles.statusDefault,
        };
    }
  };

  const statusConfig = getStatusConfig(order.status);
  const safeItems = Array.isArray(order.items) ? order.items : [];
  const formattedDate = formatOrderDate(
    order.createdAt,
    lang === 'en' ? 'en-GB' : 'it-IT'
  );

  const itemsPayloadForCart: ReorderItemPayload[] = safeItems.map(
    (item, idx) => ({
      productId:
        toSafeNumber(item.productId ?? item.product?.id ?? item.id, 0) ||
        idx + 1,
      name: item.product?.name || item.name || t('productFallback'),
      quantity: Math.max(1, Math.floor(toSafeNumber(item.quantity, 1) || 1)),
      extras: extractExtrasList(item).map((ext) => ({
        id: ext.id,
        name: ext.name,
        price: ext.price,
      })),
      notes: typeof item.notes === 'string' ? item.notes.trim() : '',
    })
  );

  const serviceMetaForCart: ReorderServiceMeta = order.orderMeta ?? {
    orderType: order.orderType ?? 'counter',
    tableNumber: order.tableNumber ?? null,
    deliveryAddress: order.deliveryAddress ?? null,
    covers: order.covers ?? null,
  };

  const coversCount = Math.max(0, Math.floor(toSafeNumber(order.covers, 0)));
  const itemsSubtotal = roundCurrency(
    safeItems.reduce((acc, item) => {
      const qty = Math.max(1, Math.floor(toSafeNumber(item.quantity, 1) || 1));
      const unit = Math.max(0, toSafeNumber(item.unitPrice ?? item.price, 0));
      return acc + roundCurrency(unit * qty);
    }, 0)
  );

  const totalOrderPrice =
    order.totalPrice !== undefined && order.totalPrice !== null
      ? Math.max(0, roundCurrency(order.totalPrice))
      : itemsSubtotal;

  const coverDifference = roundCurrency(totalOrderPrice - itemsSubtotal);
  const hasCoverCharge =
    coversCount > 0 || (order.orderType === 'table' && coverDifference > 0.009);

  const customerDisplay =
    typeof order.customerName === 'string' && order.customerName.trim()
      ? order.customerName.trim()
      : t('orderCustomerNotAvailable');
  const pickupDisplay =
    typeof order.pickupTime === 'string' && order.pickupTime.trim()
      ? order.pickupTime.trim()
      : t('orderPickupNotSpecified');

  const coverDetailText =
    coversCount > 0
      ? `${coversCount} ${
          coversCount === 1 ? t('personSingular') : t('personPlural')
        }`
      : t('orderCoverTableService');

  return (
    <div className={styles.categoryCard}>
      <div className={styles.categoryHeader}>
        <div>
          <h3 className={styles.categoryTitle}>
            {t('orderNumberTitle', { id: order.id })}
          </h3>
          <span className={styles.orderDateText}>
            {t('orderDateLabel')}
            {formattedDate ? ` ${formattedDate}` : ''}
          </span>
        </div>

        <div className={styles.orderStatusActionsGroup}>
          <span className={`${styles.statusBadge} ${statusConfig.badgeClass}`}>
            {statusConfig.label}
          </span>
          <ReorderButton
            items={itemsPayloadForCart}
            orderMeta={serviceMetaForCart}
          />
        </div>
      </div>

      <div className={styles.orderCardBody}>
        <div className={styles.orderDetailsGroup}>
          <p className={styles.marginZero}>
            <strong>{t('orderCustomerLabel')}</strong> {customerDisplay}
          </p>
          <p className={styles.marginZero}>
            <strong>{t('orderPickupLabel')}</strong> {pickupDisplay}
          </p>

          {order.orderType === 'table' && (
            <p className={styles.orderServiceType}>
              📍 <strong>{t('orderTableService')}</strong>{' '}
              {t('orderTablePrefix', { table: order.tableNumber || t('orderCustomerNotAvailable') })}
            </p>
          )}
          {order.orderType === 'delivery' && (
            <p className={styles.orderServiceType}>
              🏠 <strong>{t('orderDeliveryAddress')}</strong>{' '}
              {order.deliveryAddress || t('orderNotSpecifiedShort')}
            </p>
          )}
        </div>

        <div className={styles.cartItemCard}>
          <h4 className={styles.orderProductsTitle}>
            {t('orderedProductsTitle')}
          </h4>
          <div className={styles.orderItemsColumn}>
            {safeItems.map((item, idx) => {
              const qty = Math.max(
                1,
                Math.floor(toSafeNumber(item.quantity, 1) || 1)
              );
              const unit = Math.max(
                0,
                toSafeNumber(item.unitPrice ?? item.price, 0)
              );
              const lineTotal = roundCurrency(unit * qty);
              const extras = extractExtrasList(item);
              const rawProductName =
                item.product?.name || item.name || t('productFallback');
              const productName = translateDynamic(rawProductName);
              const translatedExtras = extras.map((e) =>
                translateDynamic(e.name)
              );

              return (
                <div key={item.id ?? idx} className={styles.orderItemRow}>
                  <div className={styles.orderItemContentCol}>
                    <span className={styles.orderItemText}>
                      - {qty}x {productName}
                    </span>
                    {translatedExtras.length > 0 && (
                      <span className={styles.orderItemExtrasHighlight}>
                        {t('orderItemExtrasLabel')}{' '}
                        {translatedExtras.join(', ')}
                      </span>
                    )}
                    {item.notes && item.notes.trim() !== '' && (
                      <span className={styles.orderItemNotesText}>
                        {t('notesPrefix')} {item.notes.trim()}
                      </span>
                    )}
                  </div>
                  <span
                    className={`${styles.productPrice} ${styles.orderItemPriceSpacing}`}
                  >
                    €{lineTotal.toFixed(2)}
                  </span>
                </div>
              );
            })}
          </div>

          {hasCoverCharge && (
            <div className={styles.orderCoverRow}>
              <span className={styles.orderCoverLabel}>
                {t('orderCoverLabel', { detail: coverDetailText })}
              </span>
              {coverDifference > 0.009 && (
                <span className={styles.orderCoverAmount}>
                  €{coverDifference.toFixed(2)}
                </span>
              )}
            </div>
          )}

          <div className={`${styles.cartTotalRow} ${styles.orderTotalDivider}`}>
            <span className={styles.cartTotalLabel}>{t('orderTotalLabel')}</span>
            <span className={styles.cartTotalValue}>
              €{totalOrderPrice.toFixed(2)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}