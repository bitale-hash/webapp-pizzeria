//src/app/page.tsx  (userNotLoggedIn)
'use client';

import React from 'react';
import { useMenuLogic } from '../hooks/useMenuLogic';
import { useGuestCheckout } from '../hooks/useGuestCheckout';
import { LanguageProvider, useLanguage } from '../context/LanguageContext';
import MenuHeader from '../components/client/MenuHeader';
import CategoryAccordion from '../components/client/CategoryAccordion';
import ProductCustomizationModal from '../components/client/ProductCustomizationModal';
import CartModal from '../components/client/CartModal';

import styles from './MenuPage.module.css';

function UserNotLoggedInContent() {
  const { t } = useLanguage();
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
    availablePickupSlots,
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
    clearCart,
    totalCartItemsCount,
  } = useMenuLogic();

  const { handleSendOrderForGuest } = useGuestCheckout(
    user,
    cart,
    totalPrice,
    pickupTime,
    clearCart,
    setIsCartOpen
  );

  if (loading) {
    return (
      <div
        className={styles.loadingMessage}
        role="status"
        aria-live="polite"
      >
        {t('loadingMenu')}
      </div>
    );
  }

  const safeCategories = Array.isArray(categories) ? categories : [];
  const safeProductsByCategory =
    productsByCategory && typeof productsByCategory === 'object'
      ? productsByCategory
      : {};
  const safeOpenCategories =
    openCategories && typeof openCategories === 'object' ? openCategories : {};

  return (
    <main className="container">
      <MenuHeader
        title={t('defaultMenuTitle')}
        subtitle={t('guestSubtitle')}
        totalCartItemsCount={totalCartItemsCount}
        onOpenCart={() => setIsCartOpen(true)}
      />

      {safeCategories.length === 0 ? (
        <p className={styles.loadingMessage}>{t('noCategories')}</p>
      ) : (
        <div
          aria-label={t('categoriesAriaLabel')}
          className={styles.categoriesContainer}
        >
          {safeCategories.map((category) => {
            const isOpen = Boolean(safeOpenCategories[category.id]);
            const categoryProducts = Array.isArray(
              safeProductsByCategory[category.slug]
            )
              ? safeProductsByCategory[category.slug]
              : [];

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
        sendOrder={handleSendOrderForGuest}
      />
    </main>
  );
}

export default function UserNotLoggedInPage() {
  return (
    <LanguageProvider>
      <UserNotLoggedInContent />
    </LanguageProvider>
  );
}