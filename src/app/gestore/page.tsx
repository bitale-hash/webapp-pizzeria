// src/app/gestore/page.tsx  
'use client';

import React from 'react';
import { useMenuLogic } from '../../hooks/useMenuLogic';
import MenuHeader from '../../components/client/MenuHeader';
import CategoryAccordion from '../../components/client/CategoryAccordion';
import ProductCustomizationModal from '../../components/client/ProductCustomizationModal';
import CartModal from '../../components/client/CartModal';
import styles from '../MenuPage.module.css';

export default function GestoreMenuPage() {
  const {
    user,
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
    pickupTime,
    setPickupTime,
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

  if (user && user.role !== 'gestore' && user.role !== 'admin') {
    return (
      <main className="container">
        <div role="alert" className={styles.loadingMessage}>
          <h1>🚫 Accesso Negato</h1>
          <p>Devi essere un gestore per accedere al punto cassa.</p>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="container">
        <div
          role="status"
          aria-live="polite"
          className={styles.loadingMessage}
        >
          Caricamento Cassa in corso... 🍕
        </div>
      </main>
    );
  }

  return (
    <main className="container">
      <MenuHeader
        title="🖥️ Punto Cassa - Nuova Ordinazione"
        subtitle="Seleziona i prodotti per il cliente al banco e invia l'ordine in cucina"
        totalCartItemsCount={totalCartItemsCount}
        onOpenCart={() => setIsCartOpen(true)}
        cartButtonText="Carrello Cassa"
      />

      {categories.length === 0 ? (
        <p className={styles.loadingMessage}>
          Nessuna categoria disponibile al momento.
        </p>
      ) : (
        <div
          aria-label="Categorie del menu cassa"
          className={styles.categoriesContainer}
        >
          {categories.map((category) => {
            const isOpen = Boolean(openCategories?.[category.id]);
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
                productButtonText="🛒 Aggiungi all'ordine"
                getProductPricing={getProductPricing}
              />
            );
          })}
        </div>
      )}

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
          onClose={() => setSelectedProduct(null)}
          onConfirm={handleConfirmAddToCart}
        />
      )}

      <CartModal
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        updateQuantity={updateQuantity}
        removeFromCart={removeFromCart}
        totalPrice={totalPrice}
        pickupTime={pickupTime}
        setPickupTime={setPickupTime}
        availablePickupSlots={availablePickupSlots}
        user={user}
        sendOrder={sendOrder}
      />
    </main>
  );
}