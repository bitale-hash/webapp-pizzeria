// src/components/client/ProductCard.tsx
'use client';

import React from 'react';
import { MenuItem, Ingredient } from '../../context/PizzeriaContext';
import styles from './ProductCard.module.css';

export interface ProductPricingInfo {
  originalPrice: number;
  finalPrice: number;
  discountPercent: number;
}

interface ProductCardProps {
  product: MenuItem;
  available: boolean;
  productIngredients: Ingredient[];
  onProductClick: (product: MenuItem) => void;
  buttonText?: string;
  pricing?: ProductPricingInfo;
}

function toSafeNumber(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export default function ProductCard({
  product,
  available,
  productIngredients,
  onProductClick,
  buttonText = '🛒 Aggiungi',
  pricing,
}: ProductCardProps) {
  const isAvailable = Boolean(available);
  const basePrice = toSafeNumber(product.price, 0);

  const rawOriginalPrice = pricing
    ? toSafeNumber(pricing.originalPrice, basePrice)
    : basePrice;
  const rawFinalPrice = pricing
    ? toSafeNumber(pricing.finalPrice, basePrice)
    : basePrice;
  const rawDiscountPercent = pricing
    ? toSafeNumber(pricing.discountPercent, 0)
    : 0;

  const hasDiscount = Boolean(
    pricing &&
      rawDiscountPercent > 0 &&
      rawFinalPrice < rawOriginalPrice
  );
  const displayPrice = hasDiscount ? rawFinalPrice : basePrice;

  const safeIngredients = Array.isArray(productIngredients)
    ? productIngredients.filter((ing): ing is Ingredient => Boolean(ing))
    : [];

  return (
    <article
      className={`${styles.productCard} ${
        !isAvailable ? styles.productCardUnavailable : ''
      }`}
    >
      {product.image ? (
        <img
          src={product.image}
          alt={product.name}
          className={styles.productImage}
        />
      ) : (
        <div className={styles.productImagePlaceholder}>🍕 Nessuna foto</div>
      )}

      <div className={styles.productContent}>
        <div className={styles.productHeaderFlex}>
          <h3 className={styles.productName}>{product.name}</h3>

          <div className={styles.productPriceBox}>
            {hasDiscount ? (
              <>
                <span className={styles.productOriginalPrice}>
                  € {rawOriginalPrice.toFixed(2)}
                </span>
                <div className={styles.productDiscountRow}>
                  <span className={styles.productDiscountBadge}>
                    -{rawDiscountPercent}%
                  </span>
                  <span className={styles.productPrice}>
                    € {displayPrice.toFixed(2)}
                  </span>
                </div>
              </>
            ) : (
              <span className={styles.productPrice}>
                € {displayPrice.toFixed(2)}
              </span>
            )}
          </div>
        </div>

        <p className={styles.productDesc}>{product.description || ''}</p>

        {safeIngredients.length > 0 && (
          <div className={styles.productIngredientsList}>
            {safeIngredients.map((ing) => (
              <span
                key={ing.id}
                className={`${styles.productIngredientTag} ${
                  ing.isSpecial
                    ? styles.productIngredientSpecial
                    : styles.productIngredientNormal
                }`}
              >
                {ing.isSpecial ? '⚠️' : ''}
                {ing.name}
              </span>
            ))}
          </div>
        )}

        <button
          type="button"
          disabled={!isAvailable}
          aria-label={
            isAvailable
              ? `${buttonText} - ${product.name}`
              : `${product.name} - Esaurito`
          }
          className={`${styles.productButton} ${
            !isAvailable ? styles.productButtonDisabled : ''
          }`}
          onClick={() => onProductClick(product)}
        >
          {isAvailable ? buttonText : 'Esaurito'}
        </button>
      </div>
    </article>
  );
}