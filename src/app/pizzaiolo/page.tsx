// src/app/pizzaiolo/page.tsx
'use client';

import React from 'react';
import { usePizzaioloLogic } from '../../hooks/usePizzaioloLogic';
import styles from '../showOrders.module.css';

import PizzaioloHeader from '../../components/pizzaiolo/PizzaioloHeader';
import DepartmentFilterBar from '../../components/pizzaiolo/DepartmentFilterBar';
import OrderCard from '../../components/OrderCard';
import OrderStatusModal from '../../components/pizzaiolo/OrderStatusModal';
import { 
  getStableColorForOrder, 
  formatDateTime, 
  renderItemText, 
  renderOrderNumberOnly 
} from '../../util/orderHelpers';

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
    sortedOrders,
    handleDelayAllOrders,
    handleAdvanceClick,
    handleConfirmAction,
    advanceOrderStatus
  } = usePizzaioloLogic();

  if (user?.role !== 'pizzaiolo' && user?.role !== 'admin') {
    return (
      <main>
        <div className={styles.container}>
          <h1 className={styles.title}>Accesso Negato</h1>
          <p className={styles.emptyText}>Questa sezione è riservata esclusivamente ai Pizzaioli.</p>
        </div>
      </main>
    );
  }

  return (
    <main>
      <div className={styles.container}>
        <PizzaioloHeader 
          activeCount={orders.length}
          completedCount={completedOrders.length}
          showHistory={showHistory}
          setShowHistory={setShowHistory}
          onDelayAll={handleDelayAllOrders}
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
              <p className={styles.emptyText}>Nessun ordine attivo trovato per il reparto selezionato.</p>
            ) : (
              sortedOrders.map(order => (
                <OrderCard 
                  key={order.id}
                  order={order}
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
              <span className={styles.historyCount}>Totale archiviati: {completedOrders.length}</span>
            </div>

            {completedOrders.length === 0 ? (
              <p className={styles.emptyText}>Nessun ordine completato nello storico.</p>
            ) : (
              <div className={styles.grid}>
                {completedOrders.map(order => (
                  <OrderCard 
                    key={order.id}
                    order={order}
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
        onClose={() => setConfirmModal({ isOpen: false, orderId: null, targetStatus: null })}
        onConfirm={handleConfirmAction}
      />
    </main>
  );
}