//src/app/page.tsx
'use client';

import { useMenuLogic } from '@/src/hooks/useMenuLogic';
import { useGuestCheckout } from '@/src/hooks/useGuestCheckout';
import MenuHeader from '../components/client/MenuHeader';
import CategoryAccordion from '@/src/components/client/CategoryAccordion';
import ProductCustomizationModal from '@/src/components/client/ProductCustomizationModal';
import CartModal from '../components/client/CartModal';

import styles from './MenuPage.module.css';

export default function UserNotLoggedInPage() {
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
    return <div className={styles.loadingMessage}>Caricamento menu in corso... 🍕</div>;
  }

  return (
    <main className="container">
      <MenuHeader
        title="Il Nostro Menu"
        subtitle="Scegli tra le nostre specialità e componi il tuo carrello"
        totalCartItemsCount={totalCartItemsCount}
        onOpenCart={() => setIsCartOpen(true)}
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