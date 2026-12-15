// components/client/sub-components/CartItemList.tsx
'use client';

import React from 'react';
import { useLanguage } from '../../../context/LanguageContext';
import styles from '../Cart.module.css';

export interface ExtraItem {
  id?: number | string;
  name: string;
  price: number;
}

export interface IngredientItem {
  id: number | string;
  name: string;
  isSpecial?: boolean;
}

export interface CartItem {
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

function toSafeNonNegativeNumber(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
}

function toSafeQuantity(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return 1;
  return Math.max(0, Math.floor(num));
}

function roundCurrency(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export default function CartItemList({
  cart,
  updateQuantity,
  removeFromCart,
}: Props) {
  const { t, translateDynamic } = useLanguage();

  if (!Array.isArray(cart) || cart.length === 0) {
    return <p className={styles.cartEmptyText}>{t('cartEmpty')}</p>;
  }

  return (
    <div className={styles.customExtrasScrollContainer}>
      {cart.map((item, index) => {
        const safeName =
          typeof item.name === 'string' && item.name.trim()
            ? item.name.trim()
            : t('productFallback');
        const displayName = translateDynamic(safeName);
        const basePrice = toSafeNonNegativeNumber(item.price, 0);
        const quantity = toSafeQuantity(item.quantity);
        const extras = Array.isArray(item.extras) ? item.extras : [];
        const ingredients = Array.isArray(item.ingredients)
          ? item.ingredients
          : [];
        const trimmedNotes =
          typeof item.notes === 'string' ? item.notes.trim() : '';

        const itemExtrasTotal = extras.reduce(
          (acc: number, ext: ExtraItem) =>
            acc + toSafeNonNegativeNumber(ext?.price, 0),
          0
        );
        const unitTotal = roundCurrency(basePrice + itemExtrasTotal);
        const itemTotal = roundCurrency(unitTotal * quantity);

        const extraNames = extras
          .map((e) =>
            typeof e?.name === 'string' ? translateDynamic(e.name.trim()) : ''
          )
          .filter(Boolean);

        return (
          <div key={`${item.id}-${index}`} className={styles.cartItemCard}>
            <div className={styles.cartItemTopRow}>
              <div>
                <h4 className={styles.cartItemName}>{displayName}</h4>

                {ingredients.length > 0 && (
                  <div className={styles.cartIngredientsWrapper}>
                    {ingredients.map((ing, ingIdx) => {
                      const ingName =
                        typeof ing?.name === 'string' ? ing.name.trim() : '';
                      if (!ingName) return null;

                      return (
                        <span
                          key={`${ing.id ?? 'ing'}-${ingIdx}`}
                          className={`${styles.cartIngredientTag} ${
                            ing.isSpecial
                              ? styles.cartIngredientSpecial
                              : styles.cartIngredientNormal
                          }`}
                        >
                          {ing.isSpecial ? '⚠️ ' : ''}
                          {translateDynamic(ingName)}
                        </span>
                      );
                    })}
                  </div>
                )}

                {trimmedNotes && (
                  <p className={styles.cartItemNotes}>
                    {t('notesPrefix')} {trimmedNotes}
                  </p>
                )}

                {extraNames.length > 0 && (
                  <p className={styles.cartItemExtras}>
                    {t('extrasPrefix')} {extraNames.join(', ')}
                  </p>
                )}
              </div>

              <span className={styles.cartItemPrice}>
                € {itemTotal.toFixed(2)}
              </span>
            </div>

            <div className={styles.cartItemBottomRow}>
              <div className={styles.customQuantityControls}>
                <button
                  type="button"
                  onClick={() => updateQuantity(item.id, -1)}
                  className={styles.customQtyBtn}
                  aria-label={t('decreaseItemQtyAria', { name: safeName })}
                  disabled={quantity <= 0}
                >
                  -
                </button>
                <span className={styles.customQtyNumber}>{quantity}</span>
                <button
                  type="button"
                  onClick={() => updateQuantity(item.id, 1)}
                  className={styles.customQtyBtn}
                  aria-label={t('increaseItemQtyAria', { name: safeName })}
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={() => removeFromCart(item.id)}
                className={styles.cartRemoveBtn}
                aria-label={t('removeItemAria', { name: safeName })}
              >
                {t('removeButton')}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}