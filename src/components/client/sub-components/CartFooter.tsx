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
  return (
    <div className={styles.cartFooterSection}>
      <div className={styles.cartTotalRow}>
        <span className={styles.cartTotalLabel}>Totale Complessivo:</span>
        <span className={styles.cartTotalValue}>€ {displayTotal.toFixed(2)}</span>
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