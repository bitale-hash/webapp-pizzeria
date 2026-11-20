// components/client/ProductCard.tsx
import React from 'react';
import { MenuItem } from '../../context/PizzeriaContext';
import styles from './ProductCard.module.css';

interface ProductIngredient {
  id: number | string;
  name: string;
  isSpecial?: boolean;
}

interface ProductCardProps {
  product: MenuItem & {
    ingredientIds?: (number | string | ProductIngredient)[];
  };
  available: boolean;
  onProductClick: (product: MenuItem) => void;
}

export default function ProductCard({ product, available, onProductClick }: ProductCardProps) {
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
          <span className={styles.productPrice}>€ {Number(product.price).toFixed(2)}</span>
        </div>

        <p className={styles.productDesc}>{product.description || ''}</p>

        {/* Gestione sicura e tipizzata degli ingredienti */}
        {product.ingredientIds && product.ingredientIds.length > 0 && (
          <div className={styles.productIngredientsList}>
            {product.ingredientIds.map((ing, index) => {
              const isObj = typeof ing === 'object' && ing !== null;
              const ingName = isObj ? (ing as ProductIngredient).name : `Ingrediente ${ing}`;
              const isSpecial = isObj ? (ing as ProductIngredient).isSpecial : false;
              const key = isObj ? (ing as ProductIngredient).id : ing;

              return (
                <span 
                  key={key ?? index} 
                  className={`${styles.productIngredientTag} ${isSpecial ? styles.productIngredientSpecial : styles.productIngredientNormal}`}
                >
                  {isSpecial ? '⚠️ ' : ''}{ingName}
                </span>
              );
            })}
          </div>
        )}

        {!available && (
          <div className={styles.unavailableNotice}>
            ⚠️ Temporaneamente non disponibile
          </div>
        )}

        <button 
          type="button" // 👈 Aggiunto per conformità alle best practices
          disabled={!available}
          className={`${styles.productButton} ${!available ? styles.productButtonDisabled : ''}`}
          onClick={() => onProductClick(product)}
        >
          {available ? '🛒 Aggiungi' : 'Esaurito'}
        </button>
      </div>
    </div>
  );
}