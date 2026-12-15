// src/components/client/CategoryAccordion.tsx 
'use client';

import React, { useId } from 'react';
import { MenuItem, Ingredient } from '../../context/PizzeriaContext';
import { useLanguage } from '../../context/LanguageContext';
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
  const { t, translateDynamic } = useLanguage();
  const panelId = useId();
  const headerId = useId();

  const safeProducts = Array.isArray(categoryProducts) ? categoryProducts : [];
  const hasIngredientsMap =
    ingredientsMap && typeof ingredientsMap.get === 'function';
  const translatedCategoryName = translateDynamic(category.name);

  return (
    <section className={styles.categoryCard} aria-labelledby={headerId}>
      <h2 id={headerId} className={styles.categoryTitle}>
        <button
          type="button"
          aria-expanded={Boolean(isOpen)}
          aria-controls={panelId}
          onClick={() => onToggleCategory(category.id)}
          className={styles.categoryHeader}
        >
          <span className={styles.categoryHeaderLeft}>
            <span className={styles.categoryName}>
              {translatedCategoryName}
            </span>
            <span className={styles.categoryCount}>{safeProducts.length}</span>
          </span>
          <span className={styles.categoryToggleText} aria-hidden="true">
            {isOpen ? t('closeCategory') : t('openCategory')}
          </span>
        </button>
      </h2>

      {isOpen && (
        <div id={panelId} className={styles.categoryBody}>
          {safeProducts.length === 0 ? (
            <p className={styles.emptyCategoryMessage}>
              {t('emptyCategory')}
            </p>
          ) : (
            <div className={styles.productsGrid}>
              {safeProducts.map((product) => {
                const available =
                  typeof isProductAvailable === 'function'
                    ? Boolean(isProductAvailable(product))
                    : true;

                const productIngredients =
                  hasIngredientsMap && Array.isArray(product.ingredientIds)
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
                    pricing={
                      getProductPricing
                        ? getProductPricing(product)
                        : undefined
                    }
                  />
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}