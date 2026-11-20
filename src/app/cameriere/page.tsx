// src/app/cameriere/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useOrders, type KdsOrder } from '../../context/OrderContext';
import styles from '../showOrders.module.css';
import OrderCard from '../../components/OrderCard';
import OrderStatusModal from '../../components/pizzaiolo/OrderStatusModal';
import {
  getStableColorForOrder,
  formatDateTime,
  renderItemText,
  renderOrderNumberOnly,
} from '../../util/orderHelpers';

export default function CamerierePage() {
  const { orders, completedOrders, advanceOrderStatus, fetchOrders } = useOrders();
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    orderId: string | null;
    targetStatus: 'completed' | null;
  }>({ isOpen: false, orderId: null, targetStatus: null });

  useEffect(() => {
    fetchOrders().finally(() => setLoading(false));
    const interval = setInterval(fetchOrders, 5000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  // Filtra solo gli ordini al tavolo attivi (ready o delivering)
  const tableActiveOrders = orders.filter(
    (order: KdsOrder) =>
      order.orderType === 'table' && (order.status === 'ready' || order.status === 'delivering')
  );

  const tableCompletedOrders = completedOrders.filter(
    (order: KdsOrder) => order.orderType === 'table'
  );

  const handleActionClick = (id: string, currentStatus: string) => {
    if (currentStatus === 'ready' || currentStatus === 'delivering') {
      setConfirmModal({ isOpen: true, orderId: id, targetStatus: 'completed' });
    }
  };

  const handleConfirmAction = async () => {
    if (confirmModal.orderId && confirmModal.targetStatus) {
      await advanceOrderStatus(confirmModal.orderId, confirmModal.targetStatus);
    }
    setConfirmModal({ isOpen: false, orderId: null, targetStatus: null });
  };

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
              onClick={() => setShowHistory(!showHistory)}
              className={styles.historyButton}
            >
              {showHistory
                ? '📋 Visualizza Attivi'
                : `📜 Storico Serviti (${tableCompletedOrders.length})`}
            </button>
          </div>
        </div>

        {loading ? (
          <p className={styles.emptyText}>Caricamento in corso...</p>
        ) : !showHistory ? (
          tableActiveOrders.length === 0 ? (
            <p className={styles.emptyText}>Nessun ordine al tavolo attivo al momento.</p>
          ) : (
            <div className={styles.grid}>
              {tableActiveOrders.map((order: KdsOrder) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  role="cameriere"
                  getStableColorForOrder={getStableColorForOrder}
                  renderOrderNumberOnly={renderOrderNumberOnly}
                  formatDateTime={formatDateTime}
                  renderItemText={renderItemText}
                  onAdvanceClick={(id, status) => handleActionClick(id, status)}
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
                    order={order}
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
        onClose={() => setConfirmModal({ isOpen: false, orderId: null, targetStatus: null })}
        onConfirm={handleConfirmAction}
      />
    </main>
  );
}