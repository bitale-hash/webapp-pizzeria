// src/app/gestore/open-tabs/page.tsx 
'use client';

import React from 'react';
import { useOpenTabs } from '../../../hooks/useOpenTabs';
import styles from './OpenTabPage.module.css';
import ConfirmModal from '../../../components/ConfirmModal';
import OpenTabSidebar from '../../../components/gestore/opentab/OpenTabSidebar';
import OpenTabDetail from '../../../components/gestore/opentab/OpenTabDetail';

export default function OpenTabPage() {
  const {
    orders,
    loading,
    selectedOrder,
    setSelectedOrder,
    paymentSelection,
    setPaymentSelection,
    submitting,
    isConfirmOpen,
    setIsConfirmOpen,
    handleQuantityChange,
    getSelectedItemsSummary,
    handlePaySelected,
  } = useOpenTabs();

  if (loading) {
    return (
      <main className="container">
        <div
          role="status"
          aria-live="polite"
          className={styles.loadingMessage}
        >
          Caricamento Open Tab in corso... 📂
        </div>
      </main>
    );
  }

  const tableLabel = selectedOrder?.tableNumber
    ? ` per il Tavolo ${selectedOrder.tableNumber}`
    : '';

  return (
    <main className="container">
      <h1 className={styles.openTabHeaderTitle}>
        📂 Open Tab - Gestione Conti Tavoli
      </h1>

      <div className={styles.openTabGrid}>
        <OpenTabSidebar
          orders={orders}
          selectedOrder={selectedOrder}
          onSelectOrder={(order) => {
            setSelectedOrder(order);
            setPaymentSelection({});
          }}
        />

        <OpenTabDetail
          selectedOrder={selectedOrder}
          paymentSelection={paymentSelection}
          onQuantityChange={handleQuantityChange}
          onOpenConfirm={() => setIsConfirmOpen(true)}
        />
      </div>

      <ConfirmModal
        isOpen={isConfirmOpen}
        title="Conferma Incasso Parziale"
        message={`Stai registrando il pagamento${tableLabel}:`}
        itemsList={getSelectedItemsSummary()}
        confirmText="Conferma Incasso"
        isLoading={submitting}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handlePaySelected}
        variant="primary"
      />
    </main>
  );
}