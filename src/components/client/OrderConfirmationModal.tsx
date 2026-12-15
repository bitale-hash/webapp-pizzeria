// components/client/OrderConfirmationModal.tsx
'use client';

import React, { useEffect, useId } from 'react';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../context/LanguageContext';
import styles from './OrderConfirmationModal.module.css';

interface ExtraItem {
  id?: number | string;
  name: string;
  price: number;
}

interface IngredientItem {
  id: number | string;
  name: string;
  isSpecial?: boolean;
}

export interface OrderConfirmationItem {
  id: string | number;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
  extras?: ExtraItem[];
  ingredients?: IngredientItem[];
}

export interface OrderConfirmationData {
  id: string | number;
  customerName: string;
  pickupTime: string;
  totalPrice: number;
  grossTotal?: number;
  discountAmount?: number;
  couponCode?: string | null;
  orderType?: string;
  covers?: number | null;
  tableServiceFee?: number;
  deliveryFee?: number;
  items: OrderConfirmationItem[];
}

interface OrderConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderData: OrderConfirmationData | null;
}

function toSafeNumber(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export default function OrderConfirmationModal({
  isOpen,
  onClose,
  orderData,
}: OrderConfirmationModalProps) {
  const { getItemDepartment } = useCart();
  const { t } = useLanguage();
  const titleId = useId();

  useEffect(() => {
    if (!isOpen || !orderData) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, orderData, onClose]);

  if (!isOpen || !orderData) return null;

  const safeItems = Array.isArray(orderData.items) ? orderData.items : [];
  const safeDiscount = Math.max(0, toSafeNumber(orderData.discountAmount, 0));
  const safeNetTotal = Math.max(0, toSafeNumber(orderData.totalPrice, 0));
  const safeGrossTotal =
    orderData.grossTotal !== undefined
      ? Math.max(0, toSafeNumber(orderData.grossTotal, safeNetTotal + safeDiscount))
      : Number((safeNetTotal + safeDiscount).toFixed(2));

  const coversCount = Math.max(0, Math.floor(toSafeNumber(orderData.covers, 0)));
  const safeTableFee = Math.max(0, toSafeNumber(orderData.tableServiceFee, 0));
  const totalTableFee = Number((safeTableFee * coversCount).toFixed(2));
  const safeDeliveryFee = Math.max(0, toSafeNumber(orderData.deliveryFee, 0));

  const showTableFeeRow = orderData.orderType === 'table' && totalTableFee > 0;
  const showDeliveryFeeRow =
    orderData.orderType === 'delivery' && safeDeliveryFee > 0;

  const calculateTimeRange = (
    timeStr: string,
    items: OrderConfirmationItem[] = []
  ): string => {
    if (!timeStr || timeStr === 'ASAP') return t('timeToBeDefined');

    const hasOnlyFixedTime =
      items.length > 0 &&
      items.every((item) => {
        const deptInfo =
          typeof getItemDepartment === 'function'
            ? getItemDepartment(item)
            : { isIgnored: false, fixedTimeMinutes: null };
        return Boolean(deptInfo?.isIgnored && deptInfo?.fixedTimeMinutes);
      });

    if (hasOnlyFixedTime && items.length > 0) {
      const firstDept =
        typeof getItemDepartment === 'function'
          ? getItemDepartment(items[0])
          : { fixedTimeMinutes: 1 };
      const fixedMinutes = Math.max(
        1,
        Math.floor(toSafeNumber(firstDept?.fixedTimeMinutes, 1))
      );
      const suffix =
        fixedMinutes === 1
          ? t('minuteSingularSuffix')
          : t('minutePluralSuffix');
      return t('readyInFixedMinutes', { minutes: fixedMinutes, suffix }).replace(
        /^L'ordine sarà pronto |^Your order will be ready /,
        ''
      );
    }

    const parts = timeStr.split(':').map(Number);
    const h = parts[0];
    const m = parts[1];
    if (
      parts.length < 2 ||
      !Number.isFinite(h) ||
      !Number.isFinite(m) ||
      h < 0 ||
      h > 23 ||
      m < 0 ||
      m > 59
    ) {
      return timeStr;
    }

    const startMins = h * 60 + m;
    const endMins = startMins + 15;

    const endH = Math.floor(endMins / 60) % 24;
    const endM = endMins % 60;

    const endTimeStr = `${String(endH).padStart(2, '0')}:${String(endM).padStart(
      2,
      '0'
    )}`;
    return t('timeBetween', { start: timeStr, end: endTimeStr });
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const personUnit =
    coversCount === 1 ? t('personSingular') : t('personPlural');

  return (
    <div
      className={styles.modalOverlay}
      onClick={handleBackdropClick}
      role="presentation"
    >
      <div
        className={styles.customModalCard}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className={styles.successIcon}>🎉</div>
        <h2
          id={titleId}
          className={`${styles.customModalTitle} ${styles.confirmationTitle}`}
        >
          {t('orderSuccessTitle')}
        </h2>
        <p className={styles.orderNumber}>
          {t('orderIdLabel', { id: orderData.id })}
        </p>

        <div className={styles.timeRangeBox}>
          <span className={styles.timeIcon}>⏰</span>
          <div>
            <p className={styles.timeLabel}>{t('estimatedPickupLabel')}</p>
            <p className={styles.timeValue}>
              {t('orderReadyPrefix')}
              <strong>
                {calculateTimeRange(orderData.pickupTime, safeItems)}
              </strong>
            </p>
          </div>
        </div>

        <div className={styles.orderDetails}>
          <h4>{t('summaryFor', { name: orderData.customerName })}</h4>
          <ul className={styles.itemsList}>
            {safeItems.map((item, index) => {
              const qty = Math.max(1, toSafeNumber(item?.quantity, 1));
              const name = item?.name || t('productFallback');
              const price = toSafeNumber(item?.price, 0);
              return (
                <li
                  key={
                    item?.id !== undefined && item?.id !== null
                      ? `${item.id}-${index}`
                      : `item-${index}`
                  }
                >
                  <span>
                    {qty}x {name}
                  </span>
                  <span>€{(price * qty).toFixed(2)}</span>
                </li>
              );
            })}
          </ul>

          {showTableFeeRow && (
            <div className={styles.totalRow}>
              <span>
                {t('coverSummaryLabel', {
                  count: coversCount,
                  unit: personUnit,
                })}
              </span>
              <span>€{totalTableFee.toFixed(2)}</span>
            </div>
          )}

          {showDeliveryFeeRow && (
            <div className={styles.totalRow}>
              <span>{t('deliveryFeeSummaryLabel')}</span>
              <span>€{safeDeliveryFee.toFixed(2)}</span>
            </div>
          )}

          {safeDiscount > 0 && (
            <>
              <div className={styles.totalRow}>
                <span>{t('subtotalSummaryLabel')}</span>
                <span>€{safeGrossTotal.toFixed(2)}</span>
              </div>
              <div className={styles.totalRow}>
                <span>
                  {t('couponSummaryLabel', {
                    code: orderData.couponCode ? ` (${orderData.couponCode})` : '',
                  })}
                </span>
                <span>-€{safeDiscount.toFixed(2)}</span>
              </div>
            </>
          )}

          <div className={styles.totalRow}>
            <span>{t('totalSummaryLabel')}</span>
            <span>€{safeNetTotal.toFixed(2)}</span>
          </div>
        </div>

        <button
          onClick={onClose}
          className={styles.productButton}
          type="button"
        >
          {t('gotItButton')}
        </button>
      </div>
    </div>
  );
}