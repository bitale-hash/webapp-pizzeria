// src/app/page.tsx
'use client';

import { useMenuLogic } from '@/src/hooks/useMenuLogic';
import { useGuestCheckout } from '@/src/hooks/useGuestCheckout';
import MenuHeader from '../components/UserNotLoggedIn/MenuHeader';
import MenuCategories from '../components/UserNotLoggedIn/MenuCategories';
import ProductModal from '../components/UserNotLoggedIn/ProductModal';
import CartModal from '../components/client/CartModal';

import styles from '../components/UserNotLoggedIn/UserNotLoggedIn.module.css';

export default function UserNotLoggedInPage() {
  const {
    user,
    menu,
    categories,
    loading,
    openCategories,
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
    isProductAvailable,
    toggleCategory,
    handleProductClick,
    handleConfirmAddToCart,
    cart,
    updateQuantity,
    removeFromCart,
    totalPrice,
    clearCart,
    totalCartItemsCount
  } = useMenuLogic();

  // Integrazione della logica pulita tramite il custom hook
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
    <main className={styles.container}>
      <MenuHeader 
        totalCartItemsCount={totalCartItemsCount} 
        onOpenCart={() => setIsCartOpen(true)} 
      />

      <MenuCategories
        categories={categories}
        menu={menu}
        openCategories={openCategories}
        toggleCategory={toggleCategory}
        isProductAvailable={isProductAvailable}
        handleProductClick={handleProductClick}
      />

      {selectedProduct && (
        <ProductModal 
          product={selectedProduct}
          notes={notes}
          setNotes={setNotes}
          availableExtras={availableExtras}
          selectedExtras={selectedExtras}
          onToggleExtra={handleToggleExtra}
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