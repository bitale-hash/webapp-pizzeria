// src/app/client/page.tsx
'use client';

import { useMenuLogic } from '../../hooks/useMenuLogic';
import { useLanguage } from '../../context/LanguageContext';
import styles from '../MenuPage.module.css';
import MenuHeader from '../../components/client/MenuHeader';
import CategoryAccordion from '../../components/client/CategoryAccordion';
import ProductCustomizationModal from '../../components/client/ProductCustomizationModal';
import CartModal from '../../components/client/CartModal';

export default function ClientHomePage() {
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

  if (loading) {
    return (
      <main className="container">
        <div
          role="status"
          aria-live="polite"
          className={styles.loadingMessage}
        >
          {t('loadingMenu')}
        </div>
      </main>
    );
  }

  const headerTitle = user
    ? t('welcomeTitle', { name: user.name })
    : t('defaultMenuTitle');

  const headerSubtitle = user ? t('welcomeSubtitle') : t('guestSubtitle');

  return (
    <main className="container">
      <MenuHeader
        title={headerTitle}
        subtitle={headerSubtitle}
        totalCartItemsCount={totalCartItemsCount}
        onOpenCart={() => setIsCartOpen(true)}
      />

      {categories.length === 0 ? (
        <p className={styles.loadingMessage}>{t('noCategories')}</p>
      ) : (
        <div
          aria-label={t('categoriesAriaLabel')}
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
                productButtonText={t('addButton')}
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