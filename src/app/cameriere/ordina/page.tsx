// src/app/cameriere/ordina/page.tsx
'use client';

import { useMenuLogic } from '@/src/hooks/useMenuLogic';
import { useWaiterCheckout } from '@/src/hooks/useWaiterCheckout';
import MenuHeader from '@/src/components/client/MenuHeader';
import CategoryAccordion from '@/src/components/client/CategoryAccordion';
import ProductCustomizationModal from '@/src/components/client/ProductCustomizationModal';

import styles from '@/src/components/client/ClientHome.module.css';

export default function CameriereOrderPage() {
  const {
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
    totalCartItemsCount
  } = useMenuLogic();

  const {
    tableNumber,
    setTableNumber,
    covers,
    setCovers,
    localError,
    setLocalError,
    isSubmitting,
    displayTotal,
    cartError,
    setCartError,
    handleWaiterSendOrder
  } = useWaiterCheckout(totalPrice, sendOrder, availablePickupSlots);

  if (loading) {
    return <div className={styles.loadingMessage}>Caricamento Menu Sala in corso... 📋</div>;
  }

  return (
    <main className={styles.container}>
      <MenuHeader 
        title="📋 Ordinazione Sala (Cameriere)"
        subtitle="Prendi le ordinazioni per i Tavoli e inviale in cucina"
        totalCartItemsCount={totalCartItemsCount}
        onOpenCart={() => setIsCartOpen(true)}
        cartButtonText="Carrello Tavolo"
      />

      <div className={styles.categoriesContainer}>
        {categories.map(category => {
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
            />
          );
        })}
      </div>

      {selectedProduct && (
        <ProductCustomizationModal 
          selectedProduct={selectedProduct}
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

      {isCartOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.customModalCard}>
            <div className={styles.customModalHeader}>
              <h2 className={styles.customModalTitle}>📋 Carrello Tavolo (Cameriere)</h2>
              <button onClick={() => setIsCartOpen(false)} className={styles.customCloseButton}>✕</button>
            </div>

            {(cartError || localError) && (
              <div className={`${styles.cartItemCard} ${styles.errorBannerContainer}`}>
                <div className={styles.errorBannerRow}>
                  <div className={styles.errorBannerContent}>
                    <span>⚠️</span>
                    <p className={`${styles.cartItemNotes} ${styles.errorText}`}>
                      {cartError || localError}
                    </p>
                  </div>
                  <button onClick={() => { setCartError(null); setLocalError(null); }} className={`${styles.customCloseButton} ${styles.errorCloseBtn}`}>✕</button>
                </div>
              </div>
            )}

            {cart.length === 0 ? (
              <p className={styles.cartEmptyText}>Nessun articolo aggiunto per questo tavolo.</p>
            ) : (
              <div className={styles.customExtrasScrollContainer}>
                {cart.map(item => {
                  const itemExtrasTotal = item.extras ? item.extras.reduce((acc: number, ext: any) => acc + ext.price, 0) : 0;
                  const itemTotal = (item.price + itemExtrasTotal) * item.quantity;

                  return (
                    <div key={item.id} className={styles.cartItemCard}>
                      <div className={styles.cartItemTopRow}>
                        <div>
                          <h4 className={styles.cartItemName}>{item.name}</h4>
                          {item.notes && <p className={styles.cartItemNotes}>Note: {item.notes}</p>}
                          {item.extras && item.extras.length > 0 && (
                            <p className={styles.cartItemExtras}>Extra: {item.extras.map((e: any) => e.name).join(', ')}</p>
                          )}
                        </div>
                        <span className={styles.cartItemPrice}>€ {itemTotal.toFixed(2)}</span>
                      </div>
                      <div className={styles.cartItemBottomRow}>
                        <div className={styles.customQuantityControls}>
                          <button onClick={() => updateQuantity(item.id, -1)} className={styles.customQtyBtn}>-</button>
                          <span className={styles.customQtyNumber}>{item.quantity}</span>
                          <button onClick={() => updateQuantity(item.id, 1)} className={styles.customQtyBtn}>+</button>
                        </div>
                        <button onClick={() => removeFromCart(item.id)} className={styles.cartRemoveBtn}>Rimuovi 🗑️</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {cart.length > 0 && (
              <div className={styles.cartFooterSection}>
                <div className={styles.cartTotalRow}>
                  <span className={styles.cartTotalLabel}>Totale Conto Tavolo:</span>
                  <span className={styles.cartTotalValue}>€ {displayTotal.toFixed(2)}</span>
                </div>

                <div className={`${styles.customQuantityBox} ${styles.mtHalf}`}>
                  <label className={styles.customLabel}>🪑 Numero Tavolo:</label>
                  <input
                    type="number"
                    min="1"
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    className={`${styles.customTextarea} ${styles.centerBoldInput}`}
                  />
                </div>

                <div className={`${styles.customQuantityBox} ${styles.mtHalf}`}>
                  <label className={styles.customLabel}>👥 Numero Coperti:</label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={covers}
                    onChange={(e) => setCovers(e.target.value)}
                    className={`${styles.customTextarea} ${styles.centerBoldInput}`}
                  />
                </div>

                <div className={`${styles.customActionButtonsRow} ${styles.mt1}`}>
                  <button onClick={() => setIsCartOpen(false)} className={styles.customSecondaryButton}>Torna al Menu</button>
                  <button 
                    onClick={() => handleWaiterSendOrder(setIsCartOpen)}
                    disabled={isSubmitting}
                    className={`${styles.customPrimaryButton} ${isSubmitting ? styles.productButtonDisabled : ''}`}
                  >
                    {isSubmitting ? 'Invio in corso...' : '🚀 Invia al Pizzaiolo (In Sospeso)'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}