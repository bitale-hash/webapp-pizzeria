// src/components/gestore/opentab/OpenTabSidebar.tsx
'use client';

import React from 'react';
import { OpenTabOrder } from '@/src/hooks/useOpenTabs';
import styles from './opentab.module.css';

interface OpenTabSidebarProps {
  orders: OpenTabOrder[];
  selectedOrder: OpenTabOrder | null;
  onSelectOrder: (order: OpenTabOrder) => void;
}

function formatTotalAmount(rawPrice: unknown): string {
  const num = typeof rawPrice === 'number' ? rawPrice : Number(rawPrice);
  const safe = Number.isFinite(num) ? num : 0;
  return safe.toFixed(2);
}

export default function OpenTabSidebar({
  orders,
  selectedOrder,
  onSelectOrder,
}: OpenTabSidebarProps) {
  const safeOrders = Array.isArray(orders) ? orders : [];

  return (
    <aside className={styles.openTabColumn} aria-label="Tavoli Aperti in Sala">
      <h3 className={styles.openTabSubHeader}>🪑 Tavoli Aperti in Sala</h3>

      {safeOrders.length === 0 ? (
        <p className={styles.openTabSubText}>Nessun tavolo aperto al momento.</p>
      ) : (
        <div className={styles.openTabList}>
          {safeOrders.map((order) => {
            const isSelected = selectedOrder?.id === order.id;

            return (
              <button
                key={order.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectOrder(order)}
                className={`${styles.openTabButton} ${
                  isSelected ? styles.openTabButtonSelected : ''
                }`}
              >
                <div className={styles.openTabTableTitle}>
                  Tavolo {order.tableNumber || 'N/A'}
                </div>
                <div className={styles.openTabCustomerName}>
                  {order.customerName}
                </div>
                <div className={styles.openTabTotalAmount}>
                  Conto Totale: € {formatTotalAmount(order.totalPrice)}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </aside>
  );
}