// src/components/gestore/opentab/OpenTabDetail.tsx
import React from 'react';
import { OpenTabOrder } from '@/src/hooks/useOpenTabs';
import styles from '@/src/components/client/ClientHome.module.css';

interface OpenTabDetailProps {
  selectedOrder: OpenTabOrder | null;
  paymentSelection: { [key: number]: number };
  onQuantityChange: (itemId: number, delta: number, maxQty: number, currentPaid: number) => void;
  onOpenConfirm: () => void;
}

export default function OpenTabDetail({
  selectedOrder,
  paymentSelection,
  onQuantityChange,
  onOpenConfirm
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

  return (
    <div className={styles.openTabColumn}>
      <div>
        <h3 className={styles.openTabSubHeader}>
          Tavolo {selectedOrder.tableNumber} {selectedOrder.customerName ? `- ${selectedOrder.customerName}` : ''}
        </h3>
        <p className={`${styles.openTabSubText} ${styles.openTabSubTextMargin}`}>
          Seleziona le quantità che i clienti desiderano saldare ora:
        </p>

        <div className={styles.openTabItemsScroll}>
          {selectedOrder.items.map((item) => {
            const unpaidQty = item.quantity - item.quantityPaid;
            const currentSelected = paymentSelection[item.id] || 0;

            if (unpaidQty <= 0) return null; // Nasconde articoli già pagati

            const displayName = (item.notes === 'Coperto' || item.name === 'Coperto') ? 'Coperto' : item.name;
            const itemUnitPrice = Number(item.unitPrice || item.price || 0);

            return (
              <div key={item.id} className={styles.openTabItemCard}>
                <div>
                  <div className={styles.openTabItemInfoName}>
                    {displayName} <span className={styles.openTabItemUnitPrice}>(€ {itemUnitPrice.toFixed(2)} cad.)</span>
                  </div>
                  <div className={styles.openTabItemDetails}>
                    Ordinati: {item.quantity} | Già pagati: {item.quantityPaid} | <strong>In sospeso: {unpaidQty}</strong>
                  </div>
                </div>

                <div className={styles.openTabActionsRow}>
                  <span className={styles.openTabPaySelectedLabel}>Paga: {currentSelected}</span>
                  <button 
                    type="button"
                    onClick={() => onQuantityChange(item.id, -1, item.quantity, item.quantityPaid)}
                    className={styles.openTabQtyBtnMinus}
                  >-</button>
                  <button 
                    type="button"
                    onClick={() => onQuantityChange(item.id, 1, item.quantity, item.quantityPaid)}
                    className={styles.openTabQtyBtnPlus}
                  >+</button>
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.openTabSubmitContainer}>
          <button
            type="button"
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