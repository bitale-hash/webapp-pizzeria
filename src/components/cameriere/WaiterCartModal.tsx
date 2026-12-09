// src/components/cameriere/WaiterCartModal.tsx 
'use client';

import React, { useEffect, useId } from 'react';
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

export interface WaiterOrderConfirmPayload {
  tableNumber: string;
  covers: string;
  totalPrice: number;
  items: CartItem[];
  onConfirmedSend: () => Promise<void>;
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
  onRequestConfirmOrder?: (payload: WaiterOrderConfirmPayload) => void;
  isExternalSubmitting?: boolean;
}

function toSafeNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function roundCurrency(value: number): number {
  return Math.round(Math.max(0, value) * 100) / 100;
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
  onRequestConfirmOrder,
  isExternalSubmitting = false,
}: Props) {
  const titleId = useId();
  const tableInputId = useId();
  const coversInputId = useId();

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
    if (!isOpen) return;

    let cancelled = false;
    const syncTotal = async () => {
      const coversNum = Math.max(1, Number.parseInt(covers, 10) || 1);
      if (typeof calculateFinalTotal === 'function') {
        await calculateFinalTotal('table', coversNum);
      }
      if (cancelled) return;
    };

    void syncTotal();

    return () => {
      cancelled = true;
    };
  }, [isOpen, covers, calculateFinalTotal]);

  if (!isOpen) return null;

  const activeError = cartError || localError;
  const safeDisplayTotal = roundCurrency(toSafeNumber(displayTotal, 0));
  const busy = isSubmitting || isExternalSubmitting;

  const executeSend = async () => {
    await handleWaiterSendOrder((open: boolean) => {
      if (!open) onClose();
    });
  };

  const handleSendClick = () => {
    if (busy) return;

    if (onRequestConfirmOrder) {
      onRequestConfirmOrder({
        tableNumber,
        covers,
        totalPrice: safeDisplayTotal,
        items: cart,
        onConfirmedSend: executeSend,
      });
      return;
    }

    void executeSend();
  };

  return (
    <div className={styles.modalOverlay}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.customModalCard}
      >
        <div className={styles.customModalHeader}>
          <h2 id={titleId} className={styles.customModalTitle}>
            📋 Carrello Tavolo (Cameriere)
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi carrello"
            className={styles.customCloseButton}
          >
            ✕
          </button>
        </div>

        {activeError && (
          <div
            role="alert"
            className={`${styles.cartItemCard} ${styles.errorBannerContainer}`}
          >
            <div className={styles.errorBannerRow}>
              <div className={styles.errorBannerContent}>
                <span>⚠️</span>
                <p className={`${styles.cartItemNotes} ${styles.errorMessageText}`}>
                  {activeError}
                </p>
              </div>
              <button
                type="button"
                aria-label="Chiudi errore"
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
              const unitPrice = toSafeNumber(item.price, 0);
              const qty = Math.max(0, toSafeNumber(item.quantity, 0));
              const itemExtrasTotal = Array.isArray(item.extras)
                ? item.extras.reduce((acc, ext) => acc + toSafeNumber(ext.price, 0), 0)
                : 0;
              const itemTotal = roundCurrency((unitPrice + itemExtrasTotal) * qty);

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
                      <span className={styles.customQtyNumber}>{qty}</span>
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
              <span className={styles.cartTotalValue}>€ {safeDisplayTotal.toFixed(2)}</span>
            </div>

            <div className={`${styles.customQuantityBox} ${styles.marginTopSmall}`}>
              <label htmlFor={tableInputId} className={styles.customLabel}>
                🪑 Numero Tavolo:
              </label>
              <input
                id={tableInputId}
                type="number"
                min="1"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                className={`${styles.customTextarea} ${styles.textAlignCenterBold}`}
              />
            </div>

            <div className={`${styles.customQuantityBox} ${styles.marginTopSmall}`}>
              <label htmlFor={coversInputId} className={styles.customLabel}>
                👥 Numero Coperti:
              </label>
              <input
                id={coversInputId}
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
                onClick={handleSendClick}
                disabled={busy}
                className={`${styles.customPrimaryButton} ${
                  busy ? styles.productButtonDisabled : ''
                }`}
              >
                {busy ? 'Invio in corso...' : '🚀 Invia al Pizzaiolo (In Sospeso)'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default CartModalCameriere;