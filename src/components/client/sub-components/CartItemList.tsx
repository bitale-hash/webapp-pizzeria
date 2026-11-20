// components/client/sub-components/CartItemList.tsx
'use client';

import React from 'react';
import styles from '../Cart.module.css';

interface ExtraItem {
  id?: number | string;
  name: string;
  price: number;
}

interface IngredientItem {
  id: number | string;
  name: string;
  isSpecial?: boolean;
}

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
  extras: ExtraItem[];
  ingredients?: IngredientItem[];
}

interface Props {
  cart: CartItem[];
  updateQuantity: (id: string, delta: number) => void;
  removeFromCart: (id: string) => void;
}

export default function CartItemList({ cart, updateQuantity, removeFromCart }: Props) {
  if (cart.length === 0) {
    return <p className={styles.cartEmptyText}>Il carrello è vuoto.</p>;
  }

  return (
    <div className={styles.customExtrasScrollContainer}>
      {cart.map(item => {
        const itemExtrasTotal = item.extras.reduce((acc: number, ext: ExtraItem) => acc + ext.price, 0);
        const itemTotal = (item.price + itemExtrasTotal) * item.quantity;

        return (
          <div key={item.id} className={styles.cartItemCard}>
            <div className={styles.cartItemTopRow}>
              <div>
                <h4 className={styles.cartItemName}>{item.name}</h4>
                
                {item.ingredients && item.ingredients.length > 0 && (
                  <div className={styles.cartIngredientsWrapper}>
                    {item.ingredients.map(ing => (
                      <span 
                        key={ing.id} 
                        className={`${styles.cartIngredientTag} ${ing.isSpecial ? styles.cartIngredientSpecial : styles.cartIngredientNormal}`}
                      >
                        {ing.isSpecial ? '⚠️ ' : ''}{ing.name}
                      </span>
                    ))}
                  </div>
                )}

                {item.notes && <p className={styles.cartItemNotes}>Note: {item.notes}</p>}
                
                {item.extras.length > 0 && (
                  <p className={styles.cartItemExtras}>
                    Extra: {item.extras.map(e => e.name).join(', ')}
                  </p>
                )}
              </div>
              <span className={styles.cartItemPrice}>€ {itemTotal.toFixed(2)}</span>
            </div>

            <div className={styles.cartItemBottomRow}>
              <div className={styles.customQuantityControls}>
                <button type="button" onClick={() => updateQuantity(item.id, -1)} className={styles.customQtyBtn}>-</button>
                <span className={styles.customQtyNumber}>{item.quantity}</span>
                <button type="button" onClick={() => updateQuantity(item.id, 1)} className={styles.customQtyBtn}>+</button>
              </div>

              <button type="button" onClick={() => removeFromCart(item.id)} className={styles.cartRemoveBtn}>
                Rimuovi 🗑️
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}