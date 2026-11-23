import React from 'react';
import { MenuItem, Ingredient } from '../../context/PizzeriaContext';
import ProductCard, { ProductPricingInfo } from './ProductCard';
import styles from './CategoryAccordion.module.css';

interface CategoryAccordionProps {
  category: {
    id: number;
    name: string;
    slug: string;
  };
  isOpen: boolean;
  categoryProducts: MenuItem[];
  ingredientsMap: Map<number, Ingredient>;
  isProductAvailable: (product: MenuItem) => boolean;
  onToggleCategory: (catId: number) => void;
  onProductClick: (product: MenuItem) => void;
  productButtonText?: string;
  getProductPricing?: (product: MenuItem) => ProductPricingInfo;
}

export default function CategoryAccordion({
  category,
  isOpen,
  categoryProducts,
  ingredientsMap,
  isProductAvailable,
  onToggleCategory,
  onProductClick,
  productButtonText,
  getProductPricing,
}: CategoryAccordionProps) {
  return (
    <div className={styles.categoryCard}>
      <div
        onClick={() => onToggleCategory(category.id)}
        className={styles.categoryHeader}
      >
        <h2 className={styles.categoryTitle}>
          {category.name}{' '}
          <span className={styles.categoryCount}>({categoryProducts.length})</span>
        </h2>
        <span className={styles.categoryToggleText}>
          {isOpen ? 'Chiudi ▲' : 'Apri ▼'}
        </span>
      </div>

      {isOpen && (
        <div className={styles.categoryBody}>
          {categoryProducts.length === 0 ? (
            <p className={styles.emptyCategoryMessage}>
              Nessun prodotto in questa categoria.
            </p>
          ) : (
            <div className={styles.productsGrid}>
              {categoryProducts.map((product) => {
                const available = isProductAvailable(product);

                const productIngredients = product.ingredientIds
                  ? product.ingredientIds
                      .map((id) => ingredientsMap.get(id))
                      .filter((ing): ing is Ingredient => Boolean(ing))
                  : [];

                return (
                  <ProductCard
                    key={product.id}
                    product={product}
                    available={available}
                    productIngredients={productIngredients}
                    onProductClick={onProductClick}
                    buttonText={productButtonText}
                    pricing={getProductPricing ? getProductPricing(product) : undefined}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}