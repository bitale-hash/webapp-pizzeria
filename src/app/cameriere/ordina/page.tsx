// src/app/cameriere/ordina/page.tsx 
'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { useMenuLogic } from '../../../hooks/useMenuLogic';
import { useWaiterCheckout } from '../../../hooks/useWaiterCheckout';
import MenuHeader from '../../../components/client/MenuHeader';
import CategoryAccordion from '../../../components/client/CategoryAccordion';
import ProductCustomizationModal from '../../../components/client/ProductCustomizationModal';
import WaiterCartModal, {
  type WaiterOrderConfirmPayload,
} from '../../../components/cameriere/WaiterCartModal';
import ConfirmModal from '../../../components/ConfirmModal';

import styles from '../../MenuPage.module.css';

export default function CameriereOrderPage() {
  const [pendingOrder, setPendingOrder] = useState<WaiterOrderConfirmPayload | null>(null);
  const [isConfirmSubmitting, setIsConfirmSubmitting] = useState(false);

  const {
    categories,
    loading,
    openCategories,
    getProductPricing,
    selectedProduct,
    setSelectedProduct,
    isCartOpen,
    setIsCartOpen,
    quantity,
    setQuantity,
    notes,
    setNotes,
    availableExtras,
    selectedExtras,
    handleToggleExtra,
    ingredientsMap,
    productsByCategory,
    isProductAvailable,
    toggleCategory,
    handleProductClick,
    handleConfirmAddToCart,
    cart,
    updateQuantity,
    removeFromCart,
    totalPrice,
    sendOrder,
    availablePickupSlots,
    totalCartItemsCount,
  } = useMenuLogic();

  const {
    tableNumber,
    isSubmitting,
    displayTotal,
    handleWaiterSendOrder,
  } = useWaiterCheckout(totalPrice, sendOrder, availablePickupSlots);

  const effectiveTotal = displayTotal || totalPrice;
  const busy = isSubmitting || isConfirmSubmitting;

  const confirmItemsList = useMemo(() => {
    const sourceItems = pendingOrder?.items ?? cart;
    if (!Array.isArray(sourceItems)) return [];

    return sourceItems.map((item) => {
      const qty = Number(item?.quantity ?? 1);
      const name = item?.name || 'Prodotto';
      const extras = Array.isArray(item?.extras)
        ? item.extras.map((ex) => ex?.name).filter(Boolean)
        : [];
      const extrasText = extras.length > 0 ? ` (+ ${extras.join(', ')})` : '';
      const notesText = item?.notes ? ` — Nota: ${item.notes}` : '';
      return `${qty}x ${name}${extrasText}${notesText}`;
    });
  }, [pendingOrder, cart]);

  const handleOpenCart = useCallback(() => {
    setIsCartOpen(true);
  }, [setIsCartOpen]);

  const handleCloseCart = useCallback(() => {
    setIsCartOpen(false);
  }, [setIsCartOpen]);

  const handleCloseCustomization = useCallback(() => {
    setSelectedProduct(null);
  }, [setSelectedProduct]);

  const handleRequestConfirmOrder = useCallback((payload: WaiterOrderConfirmPayload) => {
    setPendingOrder(payload);
  }, []);

  const handleCloseConfirmModal = useCallback(() => {
    if (isConfirmSubmitting) return;
    setPendingOrder(null);
  }, [isConfirmSubmitting]);

  const handleConfirmSendOrder = useCallback(async () => {
    if (!pendingOrder || isConfirmSubmitting) return;
    setIsConfirmSubmitting(true);
    try {
      await pendingOrder.onConfirmedSend();
      setPendingOrder(null);
    } finally {
      setIsConfirmSubmitting(false);
    }
  }, [pendingOrder, isConfirmSubmitting]);

  if (loading) {
    return (
      <div role="status" aria-live="polite" className={styles.loadingMessage}>
        Caricamento Menu Sala in corso... 📋
      </div>
    );
  }

  const activeTable = pendingOrder?.tableNumber || tableNumber;
  const activeCovers = pendingOrder?.covers;
  const activeModalTotal = Number(pendingOrder?.totalPrice ?? effectiveTotal ?? 0);

  return (
    <main className="container">
      <MenuHeader
        title="📋 Ordinazione Sala (Cameriere)"
        subtitle="Prendi le ordinazioni per i Tavoli e inviale in cucina"
        totalCartItemsCount={totalCartItemsCount}
        onOpenCart={handleOpenCart}
        cartButtonText="Carrello Tavolo"
      />

      <div className={styles.categoriesContainer}>
        {categories.map((category) => {
          const isOpen = openCategories[category.id];
          const categoryProducts = productsByCategory[category.slug] || [];

          return (
            <CategoryAccordion
              key={category.id}
              category={category}
              isOpen={isOpen}
              categoryProducts={categoryProducts}
              ingredientsMap={ingredientsMap}
              isProductAvailable={isProductAvailable}
              onToggleCategory={toggleCategory}
              onProductClick={handleProductClick}
              productButtonText="➕ Aggiungi al Tavolo"
              getProductPricing={getProductPricing}
            />
          );
        })}
      </div>

      {selectedProduct && (
        <ProductCustomizationModal
          selectedProduct={selectedProduct}
          pricing={getProductPricing(selectedProduct)}
          notes={notes}
          setNotes={setNotes}
          availableExtras={availableExtras}
          selectedExtras={selectedExtras}
          handleToggleExtra={handleToggleExtra}
          quantity={quantity}
          setQuantity={setQuantity}
          onClose={handleCloseCustomization}
          onConfirm={handleConfirmAddToCart}
        />
      )}

      <WaiterCartModal
        isOpen={isCartOpen}
        onClose={handleCloseCart}
        cart={cart}
        updateQuantity={updateQuantity}
        removeFromCart={removeFromCart}
        totalPrice={effectiveTotal}
        availablePickupSlots={availablePickupSlots}
        sendOrder={sendOrder}
        defaultTableNumber={tableNumber}
        onRequestConfirmOrder={handleRequestConfirmOrder}
        isExternalSubmitting={busy}
      />

      <ConfirmModal
        isOpen={Boolean(pendingOrder)}
        title="Conferma invio ordine in cucina"
        message={
          activeTable
            ? `Vuoi inviare l'ordine per il Tavolo ${activeTable}${activeCovers ? ` (${activeCovers} coperti)` : ''} — Totale: € ${activeModalTotal.toFixed(2)}?`
            : `Vuoi inviare l'ordine in cucina — Totale: € ${activeModalTotal.toFixed(2)}?`
        }
        itemsList={confirmItemsList}
        confirmText="Invia in cucina"
        cancelText="Annulla"
        isLoading={isConfirmSubmitting}
        onConfirm={() => void handleConfirmSendOrder()}
        onClose={handleCloseConfirmModal}
        variant="primary"
      />

      {busy && (
        <div role="status" aria-live="polite" className={styles.loadingMessage}>
          Invio ordine in corso...
        </div>
      )}

      <button
        type="button"
        onClick={() => void handleWaiterSendOrder(setIsCartOpen)}
        className={styles.hiddenActionTrigger}
        aria-hidden="true"
        tabIndex={-1}
      />
    </main>
  );
}