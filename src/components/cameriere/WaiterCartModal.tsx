// src/components/cameriere/WaiterCartModal.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useCart } from '../../context/CartContext';
import styles from '../client/ClientHome.module.css';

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

interface OrderMeta {
  orderType: string;
  tableNumber: string;
  deliveryAddress: string | null;
  covers: number;
  isPaid: boolean;
  role: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  updateQuantity: (id: string, delta: number) => void;
  removeFromCart: (id: string) => void;
  totalPrice: number;
  pickupTime: string;
  setPickupTime: (v: string) => void;
  availablePickupSlots: string[];
  user: unknown;
  sendOrder: (customerName: string, pickupTime?: string, orderMeta?: OrderMeta) => Promise<string | number | null | undefined>;
  defaultTableNumber?: string;
}

export default function WaiterCartModal({
  isOpen, onClose, cart, updateQuantity, removeFromCart,
  totalPrice, pickupTime, setPickupTime, availablePickupSlots, user, sendOrder, defaultTableNumber = '1'
}: Props) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [tableNumber, setTableNumber] = useState(defaultTableNumber);
  const [covers, setCovers] = useState('1');
  const [localError, setLocalError] = useState<string | null>(null);

  const { cartError, setCartError, calculateFinalTotal } = useCart();
  const [displayTotal, setDisplayTotal] = useState(totalPrice);

  // 🚀 Ricalcola il totale dinamico comprensivo dei coperti per il tavolo
  useEffect(() => {
    const updateDisplayTotal = async () => {
      const coversNum = parseInt(covers, 10) || 1;
      const computed = await calculateFinalTotal('table', coversNum);
      setDisplayTotal(computed);
    };
    updateDisplayTotal();
  }, [totalPrice, covers, calculateFinalTotal]);

  if (!isOpen) return null;

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.customModalCard}>
        
        {/* Header Modale */}
        <div className={styles.customModalHeader}>
          <h2 className={styles.customModalTitle}>
            📋 Carrello Tavolo (Cameriere)
          </h2>
          <button onClick={onClose} className={styles.customCloseButton}>
            ✕
          </button>
        </div>

        {/* Banner di Errore */}
        {(cartError || localError) && (
          <div className={`${styles.cartItemCard} ${styles.errorBannerContainer}`}>
            <div className={styles.errorBannerRow}>
              <div className={styles.errorBannerContent}>
                <span>⚠️</span>
                <p className={styles.cartItemNotes} style={{ color: '#fca5a5' }}>
                  {cartError || localError}
                </p>
              </div>
              <button 
                onClick={() => { setCartError(null); setLocalError(null); }} 
                className={`${styles.customCloseButton} ${styles.errorCloseBtn}`}
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Lista Articoli */}
        {cart.length === 0 ? (
          <p className={styles.cartEmptyText}>Nessun articolo aggiunto per questo tavolo.</p>
        ) : (
          <div className={styles.customExtrasScrollContainer}>
            {cart.map(item => {
              const itemExtrasTotal = item.extras ? item.extras.reduce((acc: number, ext: CartItemExtra) => acc + ext.price, 0) : 0;
              const itemTotal = (item.price + itemExtrasTotal) * item.quantity;

              return (
                <div key={item.id} className={styles.cartItemCard}>
                  <div className={styles.cartItemTopRow}>
                    <div>
                      <h4 className={styles.cartItemName}>{item.name}</h4>
                      {item.notes && <p className={styles.cartItemNotes}>Note: {item.notes}</p>}
                      {item.extras && item.extras.length > 0 && (
                        <p className={styles.cartItemExtras}>
                          Extra: {item.extras.map((e: CartItemExtra) => e.name).join(', ')}
                        </p>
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

                    <button onClick={() => removeFromCart(item.id)} className={styles.cartRemoveBtn}>
                      Rimuovi 🗑️
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Footer con Dati Tavolo, Coperti e Invio */}
        {cart.length > 0 && (
          <div className={styles.cartFooterSection}>
            <div className={styles.cartTotalRow}>
              <span className={styles.cartTotalLabel}>Totale Conto Tavolo:</span>
              <span className={styles.cartTotalValue}>€ {displayTotal.toFixed(2)}</span>
            </div>

            {/* Input Numero Tavolo */}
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

            {/* Input Coperti */}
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
              <button onClick={onClose} className={styles.customSecondaryButton}>
                Torna al Menu
              </button>

              <button 
                onClick={async () => {
                  if (isSubmitting) return;
                  
                  const tableNum = parseInt(tableNumber, 10);
                  if (!tableNumber || isNaN(tableNum) || tableNum <= 0) {
                    setLocalError('Inserisci un numero di tavolo valido.');
                    return;
                  }

                  setIsSubmitting(true);
                  setCartError(null);
                  setLocalError(null);

                  try {
                    const finalSlot = availablePickupSlots && availablePickupSlots.length > 0 ? availablePickupSlots[0] : "19:00";

                    const orderMeta: OrderMeta = {
                      orderType: 'table',
                      tableNumber: tableNumber,
                      deliveryAddress: null,
                      covers: parseInt(covers, 10) || 1,
                      isPaid: false,
                      role: 'cameriere'
                    };

                    const result = await sendOrder(`Tavolo ${tableNumber} (Cameriere)`, finalSlot, orderMeta);

                    if (!result || (typeof result === 'string' && result.startsWith('ERRORE:'))) {
                      if (typeof result === 'string') {
                        setLocalError(result.replace('ERRORE:', '').trim());
                      }
                      setIsSubmitting(false);
                      return;
                    }

                    onClose();
                  } catch (err) {
                    console.error("Errore invio ordine cameriere:", err);
                    setLocalError("Errore imprevisto durante l'invio dell'ordine.");
                  } finally {
                    setIsSubmitting(false);
                  }
                }}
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
  );
}