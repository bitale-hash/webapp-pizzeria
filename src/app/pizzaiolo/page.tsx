// src/app/pizzaiolo/page.tsx
'use client';

import React, { useMemo } from 'react';
import { usePizzaioloLogic } from '../../hooks/usePizzaioloLogic';
import type { KdsOrder } from '../../context/OrderContext';
import styles from '../showOrders.module.css';

import PizzaioloHeader from '../../components/pizzaiolo/PizzaioloHeader';
import DepartmentFilterBar from '../../components/pizzaiolo/DepartmentFilterBar';
import OrderCard, {
  type Order,
  type OrderItem,
} from '../../components/OrderCard';
import OrderStatusModal from '../../components/pizzaiolo/OrderStatusModal';
import ConfirmModal from '../../components/ConfirmModal';
import {
  getStableColorForOrder,
  formatDateTime,
  renderItemText,
  renderOrderNumberOnly,
} from '../../util/orderHelpers';

const EXCLUDED_DELAY_STATUSES = ['completed', 'ready', 'delivering'];

function toCardOrder(kdsOrder: KdsOrder): Order {
  return {
    ...(kdsOrder as unknown as Order),
    id: kdsOrder.id,
    items: Array.isArray(kdsOrder.items)
      ? kdsOrder.items.map((item) => item as unknown as OrderItem)
      : [],
  };
}

export default function PizzaioloPage() {
  const {
    user,
    departments,
    orders,
    completedOrders,
    showHistory,
    setShowHistory,
    selectedDepartmentFilter,
    setSelectedDepartmentFilter,
    confirmModal,
    setConfirmModal,
    delayModal,
    closeDelayModal,
    isDelayingOrders,
    delayFeedback,
    handleConfirmDelayAllOrders,
    sortedOrders,
    handleDelayAllOrders,
    handleAdvanceClick,
    handleConfirmAction,
    advanceOrderStatus,
  } = usePizzaioloLogic();

  const eligibleDelayOrders = useMemo(
    () =>
      orders.filter(
        (order) =>
          !EXCLUDED_DELAY_STATUSES.includes(
            String(order.status || '').toLowerCase()
          )
      ),
    [orders]
  );

  if (user?.role !== 'pizzaiolo' && user?.role !== 'admin') {
    return (
      <main>
        <div className={styles.container}>
          <h1 className={styles.title}>Accesso Negato</h1>
          <p className={styles.emptyText}>
            Questa sezione è riservata esclusivamente ai Pizzaioli.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main>
      <div className="container">
        <PizzaioloHeader
          activeCount={orders.length}
          completedCount={completedOrders.length}
          showHistory={showHistory}
          setShowHistory={setShowHistory}
          onDelayAll={handleDelayAllOrders}
          isDelaying={isDelayingOrders}
        />

        {!showHistory && departments && departments.length > 0 && (
          <DepartmentFilterBar
            departments={departments}
            selectedDepartmentFilter={selectedDepartmentFilter}
            onSelectFilter={setSelectedDepartmentFilter}
          />
        )}

        {!showHistory ? (
          <div className={styles.grid}>
            {sortedOrders.length === 0 ? (
              <p className={styles.emptyText}>
                Nessun ordine attivo trovato per il reparto selezionato.
              </p>
            ) : (
              sortedOrders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={toCardOrder(order)}
                  getStableColorForOrder={getStableColorForOrder}
                  renderOrderNumberOnly={renderOrderNumberOnly}
                  formatDateTime={formatDateTime}
                  renderItemText={renderItemText}
                  onAdvanceClick={handleAdvanceClick}
                  onRevertClick={(id) => advanceOrderStatus(id, 'pending')}
                />
              ))
            )}
          </div>
        ) : (
          <div>
            <div className={styles.historyHeader}>
              <h2 className={styles.historyTitle}>Storico Ordini Completati</h2>
              <span className={styles.historyCount}>
                Totale archiviati: {completedOrders.length}
              </span>
            </div>

            {completedOrders.length === 0 ? (
              <p className={styles.emptyText}>
                Nessun ordine completato nello storico.
              </p>
            ) : (
              <div className={styles.grid}>
                {completedOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={toCardOrder(order)}
                    isHistory={true}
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
        onClose={() =>
          setConfirmModal({ isOpen: false, orderId: null, targetStatus: null })
        }
        onConfirm={handleConfirmAction}
      />

      <ConfirmModal
        isOpen={delayModal.isOpen}
        title={`Posticipa Ordini di ${delayModal.minutes} Minuti`}
        message={
          delayFeedback
            ? delayFeedback
            : `Verranno spostati di ${delayModal.minutes} minuti ${delayModal.eligibleCount} ${
                delayModal.eligibleCount === 1
                  ? 'ordine attivo'
                  : 'ordini attivi'
              }. Gli ordini già Pronti o Completati verranno esclusi.`
        }
        itemsList={eligibleDelayOrders.map(
          (ord) =>
            `#${ord.id}${ord.customerName ? ` - ${ord.customerName}` : ''}${
              ord.pickupTime ? ` (${ord.pickupTime})` : ''
            }`
        )}
        confirmText={`Conferma (+${delayModal.minutes} min)`}
        isLoading={isDelayingOrders}
        onConfirm={handleConfirmDelayAllOrders}
        onClose={closeDelayModal}
        variant="primary"
      />
    </main>
  );
}