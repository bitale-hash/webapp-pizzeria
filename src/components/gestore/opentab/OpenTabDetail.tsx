// src/components/gestore/opentab/OpenTabDetail.tsx
'use client';

import React from 'react';
import { OpenTabOrder } from '@/src/hooks/useOpenTabs';
import styles from './opentab.module.css';

interface OpenTabDetailProps {
  selectedOrder: OpenTabOrder | null;
  paymentSelection: { [key: string | number]: number };
  onQuantityChange: (
    itemId: number,
    delta: number,
    maxQty: number,
    currentPaid: number
  ) => void;
  onOpenConfirm: () => void;
}

function toSafeNumber(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : 0;
}

export default function OpenTabDetail({
  selectedOrder,
  paymentSelection,
  onQuantityChange,
  onOpenConfirm,
}: OpenTabDetailProps) {
  if (!selectedOrder) {
    return (
      <div className={styles.openTabColumn}>
        <div className={styles.openTabColumnRightEmpty}>
          Seleziona un tavolo a sinistra per gestire il conto.
        </div>
      </div>
    );
  }

  const safeItems = Array.isArray(selectedOrder.items) ? selectedOrder.items : [];
  const selectionMap = paymentSelection && typeof paymentSelection === 'object' ? paymentSelection : {};

  let totalSelectedUnits = 0;
  let totalSelectedAmount = 0;

  const pendingRows = safeItems
    .map((item) => {
      const quantity = toSafeNumber(item.quantity);
      const quantityPaid = toSafeNumber(item.quantityPaid);
      const unpaidQty = Math.max(0, quantity - quantityPaid);

      if (unpaidQty <= 0) return null;

      const rawSelected = toSafeNumber(selectionMap[item.id] ?? 0);
      const currentSelected = Math.min(Math.max(0, rawSelected), unpaidQty);
      const displayName =
        item.notes === 'Coperto' || item.name === 'Coperto'
          ? 'Coperto'
          : item.name;
      const itemUnitPrice = toSafeNumber(item.unitPrice ?? item.price ?? 0);

      totalSelectedUnits += currentSelected;
      totalSelectedAmount += currentSelected * itemUnitPrice;

      return {
        item,
        quantity,
        quantityPaid,
        unpaidQty,
        currentSelected,
        displayName,
        itemUnitPrice,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  return (
    <div className={styles.openTabColumn}>
      <div>
        <h3 className={styles.openTabSubHeader}>
          Tavolo {selectedOrder.tableNumber || 'N/A'}{' '}
          {selectedOrder.customerName ? `- ${selectedOrder.customerName}` : ''}
        </h3>
        <p className={`${styles.openTabSubText} ${styles.openTabSubTextMargin}`}>
          Seleziona le quantità che i clienti desiderano saldare ora:
        </p>

        {pendingRows.length === 0 ? (
          <p className={styles.openTabSubText}>
            Tutte le voci di questo tavolo sono già state saldate.
          </p>
        ) : (
          <div className={styles.openTabItemsScroll}>
            {pendingRows.map(
              ({
                item,
                quantity,
                quantityPaid,
                unpaidQty,
                currentSelected,
                displayName,
                itemUnitPrice,
              }) => {
                const isMinusDisabled = currentSelected <= 0;
                const isPlusDisabled = currentSelected >= unpaidQty;

                return (
                  <div key={item.id} className={styles.openTabItemCard}>
                    <div>
                      <div className={styles.openTabItemInfoName}>
                        {displayName}{' '}
                        <span className={styles.openTabItemUnitPrice}>
                          (€ {itemUnitPrice.toFixed(2)} cad.)
                        </span>
                      </div>
                      <div className={styles.openTabItemDetails}>
                        Ordinati: {quantity} | Già pagati: {quantityPaid} |{' '}
                        <strong>In sospeso: {unpaidQty}</strong>
                      </div>
                    </div>

                    <div className={styles.openTabActionsRow}>
                      <span className={styles.openTabPaySelectedLabel}>
                        Paga: {currentSelected}
                      </span>
                      <button
                        type="button"
                        disabled={isMinusDisabled}
                        aria-label={`Riduci quantità da pagare per ${displayName}`}
                        onClick={() =>
                          onQuantityChange(item.id, -1, quantity, quantityPaid)
                        }
                        className={styles.openTabQtyBtnMinus}
                      >
                        -
                      </button>
                      <button
                        type="button"
                        disabled={isPlusDisabled}
                        aria-label={`Aumenta quantità da pagare per ${displayName}`}
                        onClick={() =>
                          onQuantityChange(item.id, 1, quantity, quantityPaid)
                        }
                        className={styles.openTabQtyBtnPlus}
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              }
            )}
          </div>
        )}

        <div className={styles.openTabSubmitContainer}>
          {totalSelectedUnits > 0 && (
            <div className={styles.openTabSubText}>
              Selezionati: <strong>{totalSelectedUnits}</strong> unità (€{' '}
              {totalSelectedAmount.toFixed(2)})
            </div>
          )}
          <button
            type="button"
            disabled={totalSelectedUnits === 0}
            onClick={onOpenConfirm}
            className={styles.openTabSubmitButton}
          >
            💳 Incassa Selezionati (Paga Parziale)
          </button>
        </div>
      </div>
    </div>
  );
}