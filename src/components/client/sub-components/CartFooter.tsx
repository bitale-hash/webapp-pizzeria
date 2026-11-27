// components/client/sub-components/CartFooter.tsx
'use client';

import React from 'react';
import styles from '../Cart.module.css';
import OrderTypeSelector from './OrderTypeSelector';
import PickupScheduleSection from './PickupScheduleSection';

interface AdditionalInfo {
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
  additionalInfo: AdditionalInfo;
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
  onSubmitOrder
}: Props) {
  const safeDiscount = Math.max(0, Number(discountAmount) || 0);
  const safeGross =
    grossTotal !== undefined
      ? Math.max(0, Number(grossTotal) || 0)
      : Math.max(0, Number(displayTotal) + safeDiscount);
  const safeNetTotal = Math.max(0, Number(displayTotal) || 0);

  const coversCount = Math.max(1, parseInt(additionalInfo.covers, 10) || 1);
  const safeTableFee = Math.max(0, Number(tableServiceFee) || 0);
  const totalTableFee = Number((safeTableFee * coversCount).toFixed(2));
  const safeDeliveryFee = Math.max(0, Number(deliveryFee) || 0);

  const hasExtraCost =
    (orderType === 'table' && totalTableFee > 0) ||
    (orderType === 'delivery' && safeDeliveryFee > 0);

  return (
    <div className={styles.cartFooterSection}>
      {orderType === 'table' && totalTableFee > 0 && (
        <div className={styles.cartTotalRow}>
          <span className={styles.cartTotalLabel}>
            Coperto ({coversCount} {coversCount === 1 ? 'persona' : 'persone'} × €{safeTableFee.toFixed(2)}):
          </span>
          <span className={styles.cartTotalLabel}>€ {totalTableFee.toFixed(2)}</span>
        </div>
      )}

      {orderType === 'delivery' && safeDeliveryFee > 0 && (
        <div className={styles.cartTotalRow}>
          <span className={styles.cartTotalLabel}>Spese di consegna:</span>
          <span className={styles.cartTotalLabel}>€ {safeDeliveryFee.toFixed(2)}</span>
        </div>
      )}

      {(safeDiscount > 0 || hasExtraCost) && (
        <div className={styles.cartTotalRow}>
          <span className={styles.cartTotalLabel}>Parziale:</span>
          <span className={styles.cartTotalLabel}>€ {safeGross.toFixed(2)}</span>
        </div>
      )}

      {safeDiscount > 0 && (
        <div className={styles.cartTotalRow}>
          <span className={styles.cartTotalLabel}>
            Sconto Coupon{appliedCouponCode ? ` (${appliedCouponCode})` : ''}:
          </span>
          <span className="badgePaid">-€ {safeDiscount.toFixed(2)}</span>
        </div>
      )}

      <div className={styles.cartTotalRow}>
        <span className={styles.cartTotalLabel}>Totale Complessivo:</span>
        <span className={styles.cartTotalValue}>€ {safeNetTotal.toFixed(2)}</span>
      </div>

      <OrderTypeSelector 
        selectedType={orderType}
        onSelectType={setOrderType}
        additionalInfo={additionalInfo}
        onInfoChange={handleInfoChange}
      />

      {orderType === 'table' && (
        <div className={`${styles.customQuantityBox} ${styles.marginTopSmall}`}>
          <label className={styles.customLabel}>
            👥 Numero di Coperti (Costo coperto a persona):
          </label>
          <input
            type="number"
            min="1"
            max="50"
            value={additionalInfo.covers}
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
        <button type="button" onClick={onClose} className={styles.customSecondaryButton}>
          Continua gli acquisti
        </button>

        <button 
          type="button"
          onClick={onSubmitOrder}
          disabled={!user || isSubmitting}
          className={`${styles.customPrimaryButton} ${(!user || isSubmitting) ? styles.productButtonDisabled : ''}`}
        >
          {isSubmitting ? 'Invio in corso...' : (user ? '🚀 Invia al Pizzaiolo' : '🔒 Accedi per Ordinare')}
        </button>
      </div>
    </div>
  );
}