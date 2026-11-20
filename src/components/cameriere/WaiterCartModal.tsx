// src/components/cameriere/WaiterCartModal.tsx
'use client';

import React, { useEffect } from 'react';
import { useCart } from '../../context/CartContext';
import { useWaiterCheckout, type SendWaiterOrderFn } from '../../hooks/useWaiterCheckout';
import styles from './WaiterCartModal.module.css';

interface CartItemExtra {
  name: string;
  price: number;
}

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
  extras?: CartItemExtra[];
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  updateQuantity: (id: string, delta: number) => void;
  removeFromCart: (id: string) => void;
  totalPrice: number;
  pickupTime?: string;
  setPickupTime?: (v: string) => void;
  availablePickupSlots: string[];
  user?: unknown;
  sendOrder: SendWaiterOrderFn;
  defaultTableNumber?: string;
}

export function CartModalCameriere({
  isOpen,
  onClose,
  cart,
  updateQuantity,
  removeFromCart,
  totalPrice,
  availablePickupSlots,
  sendOrder,
  defaultTableNumber = '1',
}: Props) {
  const { calculateFinalTotal } = useCart();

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
    handleWaiterSendOrder,
  } = useWaiterCheckout(totalPrice, sendOrder, availablePickupSlots);

  useEffect(() => {
    if (defaultTableNumber) {
      setTableNumber(defaultTableNumber);
    }
  }, [defaultTableNumber, setTableNumber]);

  useEffect(() => {
    const syncTotal = async () => {
      const coversNum = parseInt(covers, 10) || 1;
      await calculateFinalTotal('table', coversNum);
    };
    if (isOpen) {
      syncTotal();
    }
  }, [isOpen, covers, calculateFinalTotal]);

  if (!isOpen) return null;

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.customModalCard}>
        <div className={styles.customModalHeader}>
          <h2 className={styles.customModalTitle}>📋 Carrello Tavolo (Cameriere)</h2>
          <button type="button" onClick={onClose} className={styles.customCloseButton}>
            ✕
          </button>
        </div>

        {(cartError || localError) && (
          <div className={`${styles.cartItemCard} ${styles.errorBannerContainer}`}>
            <div className={styles.errorBannerRow}>
              <div className={styles.errorBannerContent}>
                <span>⚠️</span>
                <p className={`${styles.cartItemNotes} ${styles.errorMessageText}`}>
                  {cartError || localError}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCartError(null);
                  setLocalError(null);
                }}
                className={`${styles.customCloseButton} ${styles.errorCloseBtn}`}
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {cart.length === 0 ? (
          <p className={styles.cartEmptyText}>Nessun articolo aggiunto per questo tavolo.</p>
        ) : (
          <div className={styles.customExtrasScrollContainer}>
            {cart.map((item) => {
              const itemExtrasTotal = item.extras
                ? item.extras.reduce((acc, ext) => acc + ext.price, 0)
                : 0;
              const itemTotal = (item.price + itemExtrasTotal) * item.quantity;

              return (
                <div key={item.id} className={styles.cartItemCard}>
                  <div className={styles.cartItemTopRow}>
                    <div>
                      <h4 className={styles.cartItemName}>{item.name}</h4>
                      {item.notes && <p className={styles.cartItemNotes}>Note: {item.notes}</p>}
                      {item.extras && item.extras.length > 0 && (
                        <p className={styles.cartItemExtras}>
                          Extra: {item.extras.map((e) => e.name).join(', ')}
                        </p>
                      )}
                    </div>
                    <span className={styles.cartItemPrice}>€ {itemTotal.toFixed(2)}</span>
                  </div>

                  <div className={styles.cartItemBottomRow}>
                    <div className={styles.customQuantityControls}>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, -1)}
                        className={styles.customQtyBtn}
                      >
                        -
                      </button>
                      <span className={styles.customQtyNumber}>{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, 1)}
                        className={styles.customQtyBtn}
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id)}
                      className={styles.cartRemoveBtn}
                    >
                      Rimuovi 🗑️
                    </button>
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

            <div className={`${styles.customQuantityBox} ${styles.marginTopSmall}`}>
              <label className={styles.customLabel}>🪑 Numero Tavolo:</label>
              <input
                type="number"
                min="1"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                className={`${styles.customTextarea} ${styles.textAlignCenterBold}`}
              />
            </div>

            <div className={`${styles.customQuantityBox} ${styles.marginTopSmall}`}>
              <label className={styles.customLabel}>👥 Numero Coperti:</label>
              <input
                type="number"
                min="1"
                max="50"
                value={covers}
                onChange={(e) => setCovers(e.target.value)}
                className={`${styles.customTextarea} ${styles.textAlignCenterBold}`}
              />
            </div>

            <div className={`${styles.customActionButtonsRow} ${styles.marginTopMedium}`}>
              <button
                type="button"
                onClick={onClose}
                className={styles.customSecondaryButton}
              >
                Torna al Menu
              </button>

              <button
                type="button"
                onClick={() =>
                  handleWaiterSendOrder((open: boolean) => {
                    if (!open) onClose();
                  })
                }
                disabled={isSubmitting}
                className={`${styles.customPrimaryButton} ${
                  isSubmitting ? styles.productButtonDisabled : ''
                }`}
              >
                {isSubmitting ? 'Invio in corso...' : '🚀 Invia al Pizzaiolo (In Sospeso)'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default CartModalCameriere;