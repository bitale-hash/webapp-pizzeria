// src/app/cameriere/page.tsx
'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useOrders, type KdsOrder } from '../../context/OrderContext';
import styles from '../showOrders.module.css';
import OrderCard, { type Order as CardOrder } from '../../components/OrderCard';
import OrderStatusModal from '../../components/pizzaiolo/OrderStatusModal';
import {
  getStableColorForOrder,
  formatDateTime,
  renderItemText,
  renderOrderNumberOnly,
} from '../../util/orderHelpers';

function buildCardOrder(order: KdsOrder): CardOrder {
  const rawOrder = order as unknown as Record<string, unknown>;
  return {
    ...(rawOrder as unknown as CardOrder),
    id: String(order.id),
    items: Array.isArray(order.items)
      ? order.items.map((item) => ({ ...(item as unknown as Record<string, unknown>) }))
      : [],
  } as CardOrder;
}

export default function CamerierePage() {
  const { orders, completedOrders, advanceOrderStatus, fetchOrders } = useOrders();
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    orderId: string | null;
    targetStatus: 'completed' | null;
  }>({ isOpen: false, orderId: null, targetStatus: null });

  const isFetchingRef = useRef(false);

  const runFetchOrders = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      await fetchOrders();
    } finally {
      isFetchingRef.current = false;
    }
  }, [fetchOrders]);

  useEffect(() => {
    let active = true;
    void runFetchOrders().finally(() => {
      if (active) {
        setLoading(false);
      }
    });

    const interval = setInterval(() => {
      void runFetchOrders();
    }, 5000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [runFetchOrders]);

  const tableActiveOrders = useMemo(
    () =>
      orders.filter(
        (order: KdsOrder) =>
          order.orderType === 'table' &&
          (order.status === 'ready' || order.status === 'delivering')
      ),
    [orders]
  );

  const tableCompletedOrders = useMemo(
    () =>
      completedOrders.filter((order: KdsOrder) => order.orderType === 'table'),
    [completedOrders]
  );

  const handleActionClick = useCallback((id: string, currentStatus: string) => {
    if (currentStatus === 'ready' || currentStatus === 'delivering') {
      setConfirmModal({ isOpen: true, orderId: id, targetStatus: 'completed' });
    }
  }, []);

  const handleCloseModal = useCallback(() => {
    if (isUpdatingStatus) return;
    setConfirmModal({ isOpen: false, orderId: null, targetStatus: null });
  }, [isUpdatingStatus]);

  const handleConfirmAction = useCallback(async () => {
    if (!confirmModal.orderId || !confirmModal.targetStatus || isUpdatingStatus) {
      return;
    }
    setIsUpdatingStatus(true);
    try {
      await advanceOrderStatus(confirmModal.orderId, confirmModal.targetStatus);
    } finally {
      setIsUpdatingStatus(false);
      setConfirmModal({ isOpen: false, orderId: null, targetStatus: null });
    }
  }, [confirmModal, isUpdatingStatus, advanceOrderStatus]);

  return (
    <main>
      <div className="container">
        <div className={styles.header}>
          <div>
            <h1 className={styles.title}>🛎️ Dashboard Cameriere (Servizio al Tavolo)</h1>
            <p className={styles.emptyText}>Gestione tavoli e storico ordini serviti.</p>
          </div>

          <div className={styles.headerActions}>
            <span className={styles.badge}>Da Servire: {tableActiveOrders.length}</span>
            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              className={styles.historyButton}
            >
              {showHistory
                ? '📋 Visualizza Attivi'
                : `📜 Storico Serviti (${tableCompletedOrders.length})`}
            </button>
          </div>
        </div>

        {loading ? (
          <p role="status" className={styles.emptyText}>
            Caricamento in corso...
          </p>
        ) : !showHistory ? (
          tableActiveOrders.length === 0 ? (
            <p className={styles.emptyText}>Nessun ordine al tavolo attivo al momento.</p>
          ) : (
            <div className={styles.grid}>
              {tableActiveOrders.map((order: KdsOrder) => (
                <OrderCard
                  key={order.id}
                  order={buildCardOrder(order)}
                  role="cameriere"
                  getStableColorForOrder={getStableColorForOrder}
                  renderOrderNumberOnly={renderOrderNumberOnly}
                  formatDateTime={formatDateTime}
                  renderItemText={renderItemText}
                  onAdvanceClick={handleActionClick}
                />
              ))}
            </div>
          )
        ) : (
          <div>
            <div className={styles.historyHeader}>
              <h2 className={styles.historyTitle}>Storico Tavoli Serviti</h2>
              <span className={styles.historyCount}>
                Totale archiviati: {tableCompletedOrders.length}
              </span>
            </div>

            {tableCompletedOrders.length === 0 ? (
              <p className={styles.emptyText}>Nessun ordine al tavolo nello storico.</p>
            ) : (
              <div className={styles.grid}>
                {tableCompletedOrders.map((order: KdsOrder) => (
                  <OrderCard
                    key={order.id}
                    order={buildCardOrder(order)}
                    isHistory={true}
                    role="cameriere"
                    getStableColorForOrder={getStableColorForOrder}
                    renderOrderNumberOnly={renderOrderNumberOnly}
                    formatDateTime={formatDateTime}
                    renderItemText={renderItemText}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <OrderStatusModal
        isOpen={confirmModal.isOpen}
        targetStatus={confirmModal.targetStatus}
        onClose={handleCloseModal}
        onConfirm={handleConfirmAction}
      />
    </main>
  );
}