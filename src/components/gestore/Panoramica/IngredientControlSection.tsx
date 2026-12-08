// components/gestore/Panoramica/IngredientControlSection.tsx
'use client';

import React from 'react';
import styles from './IngredientControlSection.module.css';

export interface Ingredient {
  id: number | string;
  name: string;
  price: number;
  isSpecial: boolean;
  inStock: boolean;
}

interface IngredientControlSectionProps {
  ingredients: Ingredient[];
  updatingId: number | string | null;
  onToggleStock: (id: number | string, currentInStock: boolean) => void;
}

function formatPrice(rawPrice: unknown): string {
  const numeric = typeof rawPrice === 'number' ? rawPrice : Number(rawPrice);
  const safeValue = Number.isFinite(numeric) ? numeric : 0;
  return safeValue.toFixed(2);
}

export default function IngredientControlSection({
  ingredients,
  updatingId,
  onToggleStock,
}: IngredientControlSectionProps) {
  const safeIngredients = Array.isArray(ingredients) ? ingredients : [];

  return (
    <section className={styles.ingredientsSection} aria-label="Controllo Ingredienti">
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionHeading}>🍅 Controllo Ingredienti</h2>
        <span className={styles.badgeCount}>{safeIngredients.length} totali</span>
      </div>

      {safeIngredients.length === 0 ? (
        <p className={styles.noDataText}>Nessun ingrediente trovato.</p>
      ) : (
        <div className={styles.ingredientsListContainer}>
          {safeIngredients.map((ing) => {
            const isUpdating = updatingId !== null && String(updatingId) === String(ing.id);

            let rowModifierClass = styles.rowAvailable;
            if (ing.isSpecial) {
              rowModifierClass = styles.rowSpecial;
            } else if (!ing.inStock) {
              rowModifierClass = styles.rowUnavailable;
            }

            const actionLabel = ing.inStock ? 'Segna Finito' : 'Ripristina';

            return (
              <div
                key={ing.id}
                className={`${styles.ingredientRow} ${rowModifierClass}`}
              >
                <div className={styles.ingredientInfo}>
                  <span className={styles.ingredientMainText}>
                    {ing.name}{' '}
                    <span className={styles.priceSpan}>
                      (€ {formatPrice(ing.price)})
                    </span>
                  </span>

                  <div className={styles.subInfoLine}>
                    {ing.isSpecial && (
                      <span className={styles.specialTag}>
                        ⚠️ [Speciale/Allergene]
                      </span>
                    )}
                    <span
                      className={`${ing.inStock ? styles.statusGreen : styles.statusRed} ${styles.boldText}`}
                    >
                      {ing.inStock ? '• Disponibile' : '• Finito'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isUpdating}
                  aria-busy={isUpdating}
                  aria-label={`${actionLabel} ${ing.name}`}
                  onClick={() => onToggleStock(ing.id, ing.inStock)}
                  className={`${styles.toggleBtn} ${
                    ing.inStock ? styles.btnMakeUnavailable : styles.btnMakeAvailable
                  }`}
                >
                  {isUpdating ? '...' : actionLabel}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}