// components/client/sub-components/CartFooter.tsx
'use client';

import React from 'react';
import { useLanguage } from '../../../context/LanguageContext';
import styles from '../Cart.module.css';
import OrderTypeSelector from './OrderTypeSelector';
import PickupScheduleSection from './PickupScheduleSection';

export interface CartAdditionalInfo {
  tableNumber: string;
  deliveryAddress: string;
  covers: string;
}

interface Props {
  displayTotal: number;
  grossTotal?: number;
  discountAmount?: number;
  appliedCouponCode?: string | null;
  tableServiceFee?: number;
  deliveryFee?: number;
  orderType: string;
  setOrderType: (type: string) => void;
  additionalInfo: CartAdditionalInfo;
  handleInfoChange: (field: string, value: string) => void;
  hasOnlyFixedTime: boolean;
  fixedMinutes: number;
  pickupTime: string;
  setPickupTime: (v: string) => void;
  availablePickupSlots: string[];
  user: unknown;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmitOrder: () => void;
}

function toSafeNonNegative(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export default function CartFooter({
  displayTotal,
  grossTotal,
  discountAmount = 0,
  appliedCouponCode = null,
  tableServiceFee = 0,
  deliveryFee = 0,
  orderType,
  setOrderType,
  additionalInfo,
  handleInfoChange,
  hasOnlyFixedTime,
  fixedMinutes,
  pickupTime,
  setPickupTime,
  availablePickupSlots,
  user,
  isSubmitting,
  onClose,
  onSubmitOrder,
}: Props) {
  const { t } = useLanguage();
  const safeDiscount = roundCurrency(toSafeNonNegative(discountAmount, 0));
  const safeNetTotal = roundCurrency(toSafeNonNegative(displayTotal, 0));
  const safeGross =
    grossTotal !== undefined
      ? roundCurrency(toSafeNonNegative(grossTotal, 0))
      : roundCurrency(safeNetTotal + safeDiscount);

  const rawCovers =
    typeof additionalInfo?.covers === 'string' ? additionalInfo.covers : '1';
  const parsedCovers = Number.parseInt(rawCovers, 10);
  const coversCount =
    Number.isFinite(parsedCovers) && parsedCovers >= 1 ? parsedCovers : 1;

  const safeTableFee = toSafeNonNegative(tableServiceFee, 0);
  const totalTableFee = roundCurrency(safeTableFee * coversCount);
  const safeDeliveryFee = roundCurrency(toSafeNonNegative(deliveryFee, 0));

  const hasExtraCost =
    (orderType === 'table' && totalTableFee > 0) ||
    (orderType === 'delivery' && safeDeliveryFee > 0);

  const canSubmit = Boolean(user) && !isSubmitting;
  const submitButtonLabel = isSubmitting
    ? t('submittingOrder')
    : user
      ? t('sendOrderButton')
      : t('loginToOrderButton');

  const personUnit =
    coversCount === 1 ? t('personSingular') : t('personPlural');

  return (
    <div className={styles.cartFooterSection}>
      {orderType === 'table' && totalTableFee > 0 && (
        <div className={styles.cartTotalRow}>
          <span className={styles.cartTotalLabel}>
            {t('coverChargeLabel', {
              count: coversCount,
              unit: personUnit,
              fee: safeTableFee.toFixed(2),
            })}
          </span>
          <span className={styles.cartTotalLabel}>
            € {totalTableFee.toFixed(2)}
          </span>
        </div>
      )}

      {orderType === 'delivery' && safeDeliveryFee > 0 && (
        <div className={styles.cartTotalRow}>
          <span className={styles.cartTotalLabel}>{t('deliveryFeeLabel')}</span>
          <span className={styles.cartTotalLabel}>
            € {safeDeliveryFee.toFixed(2)}
          </span>
        </div>
      )}

      {(safeDiscount > 0 || hasExtraCost) && (
        <div className={styles.cartTotalRow}>
          <span className={styles.cartTotalLabel}>{t('subtotalLabel')}</span>
          <span className={styles.cartTotalLabel}>
            € {safeGross.toFixed(2)}
          </span>
        </div>
      )}

      {safeDiscount > 0 && (
        <div className={styles.cartTotalRow}>
          <span className={styles.cartTotalLabel}>
            {t('couponDiscountLabel', {
              code: appliedCouponCode ? ` (${appliedCouponCode})` : '',
            })}
          </span>
          <span className="badgePaid">-€ {safeDiscount.toFixed(2)}</span>
        </div>
      )}

      <div className={styles.cartTotalRow}>
        <span className={styles.cartTotalLabel}>{t('grandTotalLabel')}</span>
        <span className={styles.cartTotalValue}>
          € {safeNetTotal.toFixed(2)}
        </span>
      </div>

      <OrderTypeSelector
        selectedType={orderType}
        onSelectType={setOrderType}
        additionalInfo={additionalInfo}
        onInfoChange={handleInfoChange}
      />

      {orderType === 'table' && (
        <div className={`${styles.customQuantityBox} ${styles.marginTopSmall}`}>
          <label htmlFor="cart-covers-input" className={styles.customLabel}>
            {t('coversLabel')}
          </label>
          <input
            id="cart-covers-input"
            type="number"
            min="1"
            max="50"
            value={rawCovers}
            onChange={(e) => handleInfoChange('covers', e.target.value)}
            className={`${styles.customTextarea} ${styles.textAlignCenterBold}`}
          />
        </div>
      )}

      <PickupScheduleSection
        hasOnlyFixedTime={hasOnlyFixedTime}
        fixedMinutes={fixedMinutes}
        pickupTime={pickupTime}
        setPickupTime={setPickupTime}
        availablePickupSlots={availablePickupSlots}
      />

      <div className={styles.customActionButtonsRow}>
        <button
          type="button"
          onClick={onClose}
          className={styles.customSecondaryButton}
        >
          {t('continueShopping')}
        </button>

        <button
          type="button"
          onClick={onSubmitOrder}
          disabled={!canSubmit}
          aria-busy={isSubmitting}
          className={`${styles.customPrimaryButton} ${
            !canSubmit ? styles.productButtonDisabled : ''
          }`}
        >
          {submitButtonLabel}
        </button>
      </div>
    </div>
  );
}