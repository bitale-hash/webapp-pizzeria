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

export default function ProductCard({
  product,
  available,
  productIngredients,
  onProductClick,
  buttonText = '🛒 Aggiungi',
  pricing,
}: ProductCardProps) {
  const basePrice = Number(product.price) || 0;
  const hasDiscount = Boolean(
    pricing && pricing.discountPercent > 0 && pricing.finalPrice < pricing.originalPrice
  );
  const displayPrice = hasDiscount ? pricing!.finalPrice : basePrice;

  return (
    <div className={`${styles.productCard} ${!available ? styles.productCardUnavailable : ''}`}>
      {product.image ? (
        <img src={product.image} alt={product.name} className={styles.productImage} />
      ) : (
        <div className={styles.productImagePlaceholder}>🍕 Nessuna foto</div>
      )}

      <div className={styles.productContent}>
        <div className={styles.productHeaderFlex}>
          <h3 className={styles.productName}>{product.name}</h3>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
            {hasDiscount ? (
              <>
                <span
                  style={{
                    fontSize: '0.8rem',
                    textDecoration: 'line-through',
                    opacity: 0.65,
                  }}
                >
                  € {pricing!.originalPrice.toFixed(2)}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '1px 6px',
                      borderRadius: '999px',
                      backgroundColor: '#dc2626',
                      color: '#fff',
                    }}
                  >
                    -{pricing!.discountPercent}%
                  </span>
                  <span className={styles.productPrice}>€ {displayPrice.toFixed(2)}</span>
                </div>
              </>
            ) : (
              <span className={styles.productPrice}>€ {displayPrice.toFixed(2)}</span>
            )}
          </div>
        </div>

        <p className={styles.productDesc}>{product.description || ''}</p>

        {productIngredients.length > 0 && (
          <div className={styles.productIngredientsList}>
            {productIngredients.map((ing) => ing && (
              <span
                key={ing.id}
                className={`${styles.productIngredientTag} ${
                  ing.isSpecial ? styles.productIngredientSpecial : styles.productIngredientNormal
                }`}
              >
                {ing.isSpecial ? '⚠️' : ''}{ing.name}
              </span>
            ))}
          </div>
        )}

        <button
          type="button"
          disabled={!available}
          className={`${styles.productButton} ${!available ? styles.productButtonDisabled : ''}`}
          onClick={() => onProductClick(product)}
        >
          {available ? buttonText : 'Esaurito'}
        </button>
      </div>
    </div>
  );
}