// src/app/cameriere/ordina/page.tsx
'use client';

import React, { useCallback } from 'react';
import { useMenuLogic } from '../../../hooks/useMenuLogic';
import { useWaiterCheckout } from '../../../hooks/useWaiterCheckout';
import MenuHeader from '../../../components/client/MenuHeader';
import CategoryAccordion from '../../../components/client/CategoryAccordion';
import ProductCustomizationModal from '../../../components/client/ProductCustomizationModal';
import WaiterCartModal from '../../../components/cameriere/WaiterCartModal';

import styles from '../../MenuPage.module.css';

export default function CameriereOrderPage() {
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

  const handleOpenCart = useCallback(() => {
    setIsCartOpen(true);
  }, [setIsCartOpen]);

  const handleCloseCart = useCallback(() => {
    setIsCartOpen(false);
  }, [setIsCartOpen]);

  const handleCloseCustomization = useCallback(() => {
    setSelectedProduct(null);
  }, [setSelectedProduct]);

  if (loading) {
    return (
      <div role="status" aria-live="polite" className={styles.loadingMessage}>
        Caricamento Menu Sala in corso... 📋
      </div>
    );
  }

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
        totalPrice={displayTotal || totalPrice}
        availablePickupSlots={availablePickupSlots}
        sendOrder={sendOrder}
        defaultTableNumber={tableNumber}
      />

      {isSubmitting && (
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