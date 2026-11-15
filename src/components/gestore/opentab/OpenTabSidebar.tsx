// src/components/gestore/opentab/OpenTabSidebar.tsx

import React from 'react';
import { OpenTabOrder } from '@/src/hooks/useOpenTabs';
import styles from '@/src/components/client/ClientHome.module.css';

interface OpenTabSidebarProps {
  orders: OpenTabOrder[];
  selectedOrder: OpenTabOrder | null;
  onSelectOrder: (order: OpenTabOrder) => void;
}

export default function OpenTabSidebar({ orders, selectedOrder, onSelectOrder }: OpenTabSidebarProps) {
  return (
    <div className={styles.openTabColumn}>
      <h3 className={styles.openTabSubHeader}>🪑 Tavoli Aperti in Sala</h3>
      {orders.length === 0 ? (
        <p className={styles.openTabSubText}>Nessun tavolo aperto al momento.</p>
      ) : (
        <div className={styles.openTabList}>
          {orders.map(order => {
            const isSelected = selectedOrder?.id === order.id;
            return (
              <button
                key={order.id}
                onClick={() => onSelectOrder(order)}
                className={`${styles.openTabButton} ${isSelected ? styles.openTabButtonSelected : ''}`}
              >
                <div className={styles.openTabTableTitle}>Tavolo {order.tableNumber || 'N/A'}</div>
                <div className={styles.openTabCustomerName}>{order.customerName}</div>
                <div className={styles.openTabTotalAmount}>
                  Conto Totale: € {Number(order.totalPrice).toFixed(2)}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}