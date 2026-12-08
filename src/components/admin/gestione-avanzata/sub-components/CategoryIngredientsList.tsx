// components/admin/panoramica/CategoryIngredientsList.tsx
"use client";

import React, { useCallback } from "react";
import styles from "../Category.module.css";

export interface Category {
  id: number;
  name: string;
  slug: string;
  hasIngredients: boolean;
}

export interface Ingredient {
  id: number;
  name: string;
  price?: number;
  isSpecial?: boolean;
  inStock?: boolean;
}

interface Props {
  activeCategory: Category;
  ingredients: Ingredient[];
  quantities: Record<string, number | string>;
  onQuantityChange: (
    categoryId: number,
    ingredientId: number,
    value: string
  ) => void;
}

export default function CategoryIngredientsList({
  activeCategory,
  ingredients,
  quantities,
  onQuantityChange,
}: Props) {
  const handleInputChange = useCallback(
    (ingredientId: number, value: string) => {
      onQuantityChange(activeCategory.id, ingredientId, value);
    },
    [activeCategory.id, onQuantityChange]
  );

  return (
    <div className={styles.categoryContentBox}>
      <div className={styles.categorySubHeader}>
        <span>
          Categoria attiva:{" "}
          <strong className={styles.categoryActiveStrong}>
            {activeCategory.name}
          </strong>
        </span>
        <span className={styles.totalCountBadge}>
          {ingredients.length} ingredienti totali
        </span>
      </div>

      {ingredients.length === 0 ? (
        <p className="subtitle">
          Nessun ingrediente disponibile per questa categoria.
        </p>
      ) : (
        ingredients.map((ingredient) => {
          const key = `${activeCategory.id}-${ingredient.id}`;
          const currentQty = quantities[key] ?? "";

          return (
            <div key={ingredient.id} className={styles.categoryRowItem}>
              <div className={styles.ingredientInfo}>
                <span className={styles.ingredientMainText}>
                  {ingredient.name}
                </span>
                <span className={styles.ingredientPrice}>
                  Quantità standard per porzione
                </span>
              </div>

              <div className={styles.flexAlignCenter}>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  aria-label={`Quantità per ${ingredient.name} in ${activeCategory.name}`}
                  value={currentQty}
                  onChange={(e) =>
                    handleInputChange(ingredient.id, e.target.value)
                  }
                  placeholder="0"
                  className={styles.quantityInput}
                />
                <span className={styles.unitLabel}>g/ml</span>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}