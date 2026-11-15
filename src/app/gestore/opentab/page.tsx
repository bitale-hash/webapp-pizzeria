// src/app/gestore/open-tabs/page.tsx
'use client';

import { useOpenTabs } from '@/src/hooks/useOpenTabs';
import styles from '@/src/components/client/ClientHome.module.css';
import ConfirmModal from '@/src/components/ConfirmModal';
import OpenTabSidebar from '@/src/components/gestore/opentab/OpenTabSidebar';
import OpenTabDetail from '@/src/components/gestore/opentab/OpenTabDetail';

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
    handlePaySelected
  } = useOpenTabs();

  if (loading) return <div className={styles.loadingMessage}>Caricamento Open Tab in corso... 📂</div>;

  return (
    <main className={`${styles.container} ${styles.openTabPageContainer}`}>
      <h1 className={styles.openTabHeaderTitle}>📂 Open Tab - Gestione Conti Tavoli</h1>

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
        message={`Stai registrando il pagamento per il Tavolo ${selectedOrder?.tableNumber || ''}:`}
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