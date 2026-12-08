// components/admin/MenuList.tsx
'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePizzeria } from '../../context/PizzeriaContext';
import styles from './MenuList.module.css';

const CARD_TITLE_STYLE: React.CSSProperties = {
  marginBottom: '1.5rem',
};

export default function MenuList() {
  const {
    menu,
    categories,
    ingredients,
    deleteProduct,
    reorderCategories,
    reorderProducts,
  } = usePizzeria();

  const [openCategories, setOpenCategories] = useState<Record<number, boolean>>({});
  const [isReordering, setIsReordering] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const safeCategories = Array.isArray(categories) ? categories : [];
  const safeMenu = Array.isArray(menu) ? menu : [];
  const safeIngredients = Array.isArray(ingredients) ? ingredients : [];

  const ingredientsById = useMemo(() => {
    const map = new Map<number, (typeof safeIngredients)[number]>();
    for (const ing of safeIngredients) {
      map.set(ing.id, ing);
    }
    return map;
  }, [safeIngredients]);

  const toggleCategory = useCallback((id: number) => {
    setOpenCategories((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  }, []);

  const handleHeaderKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>, id: number) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleCategory(id);
      }
    },
    [toggleCategory]
  );

  const handleMoveCategory = useCallback(
    async (index: number, direction: 'up' | 'down') => {
      if (isReordering) return;
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= safeCategories.length) return;

      const newCategories = [...safeCategories];
      const temp = newCategories[index];
      newCategories[index] = newCategories[targetIndex];
      newCategories[targetIndex] = temp;

      setIsReordering(true);
      try {
        await Promise.resolve(reorderCategories(newCategories));
      } finally {
        setIsReordering(false);
      }
    },
    [isReordering, safeCategories, reorderCategories]
  );

  const handleMoveProduct = useCallback(
    async (categorySlug: string, index: number, direction: 'up' | 'down') => {
      if (isReordering) return;
      setIsReordering(true);
      try {
        await Promise.resolve(reorderProducts(categorySlug, index, direction));
      } finally {
        setIsReordering(false);
      }
    },
    [isReordering, reorderProducts]
  );

  const handleDeleteProduct = useCallback(
    async (id: number) => {
      if (deletingId !== null) return;
      setDeletingId(id);
      setDeleteError(null);

      try {
        await deleteProduct(id);
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : "Errore nell'eliminazione del prodotto";
        setDeleteError(message);
      } finally {
        setDeletingId(null);
      }
    },
    [deletingId, deleteProduct]
  );

  if (safeCategories.length === 0) {
    return <p className={styles.noCategories}>Nessuna categoria disponibile.</p>;
  }

  return (
    <div className="section">
      <h3 className="cardTitle" style={CARD_TITLE_STYLE}>
        Elenco Categorie e Prodotti nel Menù
      </h3>

      {deleteError && (
        <div role="alert" className={styles.deleteErrorMessage || styles.noProducts}>
          {deleteError}
        </div>
      )}

      {safeCategories.map((category, index) => {
        const isOpen = openCategories[category.id] ?? false;
        const categoryProducts = safeMenu.filter(
          (prod) => prod.category === category.slug
        );
        const moveUpDisabled = index === 0 || isReordering;
        const moveDownDisabled =
          index === safeCategories.length - 1 || isReordering;

        return (
          <div key={category.id} className={styles.categoryCard}>
            <div
              role="button"
              tabIndex={0}
              aria-expanded={isOpen}
              onClick={() => toggleCategory(category.id)}
              onKeyDown={(e) => handleHeaderKeyDown(e, category.id)}
              className={styles.categoryHeader}
            >
              <h4 className={styles.categoryTitle}>
                {category.name}{' '}
                <span className={styles.categoryCount}>
                  ({categoryProducts.length} prodotti)
                </span>
              </h4>

              <div
                className={styles.categoryActions}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => void handleMoveCategory(index, 'up')}
                  disabled={moveUpDisabled}
                  aria-label={`Sposta categoria ${category.name} su`}
                  className={`${styles.moveButton} ${
                    moveUpDisabled ? styles.disabled : ''
                  }`}
                  title="Sposta categoria su"
                >
                  ▲
                </button>

                <button
                  type="button"
                  onClick={() => void handleMoveCategory(index, 'down')}
                  disabled={moveDownDisabled}
                  aria-label={`Sposta categoria ${category.name} giù`}
                  className={`${styles.moveButton} ${
                    moveDownDisabled ? styles.disabled : ''
                  }`}
                  title="Sposta categoria giù"
                >
                  ▼
                </button>

                <span className={styles.toggleText}>
                  {isOpen ? 'Chiudi' : 'Apri'}
                </span>
              </div>
            </div>

            <AnimatePresence>
              {isOpen && (
                <motion.div
                  key={`content-${category.id}`}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className={styles.motionWrapper}
                >
                  <div className={styles.productsContainer}>
                    {categoryProducts.length === 0 ? (
                      <p className={styles.noProducts}>
                        Nessun prodotto in questa categoria.
                      </p>
                    ) : (
                      categoryProducts.map((product, pIndex) => {
                        const productIngredients = Array.isArray(
                          product.ingredientIds
                        )
                          ? product.ingredientIds
                              .map((id) => ingredientsById.get(id))
                              .filter(
                                (
                                  ing
                                ): ing is NonNullable<
                                  ReturnType<typeof ingredientsById.get>
                                > => Boolean(ing)
                              )
                          : [];

                        const parsedPrice = Number(product.price);
                        const formattedPrice = Number.isFinite(parsedPrice)
                          ? parsedPrice.toFixed(2)
                          : '0.00';

                        const prodUpDisabled = pIndex === 0 || isReordering;
                        const prodDownDisabled =
                          pIndex === categoryProducts.length - 1 ||
                          isReordering;
                        const isDeletingThis = deletingId === product.id;

                        return (
                          <div key={product.id} className={styles.productCard}>
                            <div className={styles.productInfoWrapper}>
                              {product.image && (
                                <img
                                  src={product.image}
                                  alt={product.name}
                                  className={styles.productImage}
                                />
                              )}
                              <div>
                                <h5 className={styles.productName}>
                                  {product.name}
                                </h5>
                                {product.description && (
                                  <p className={styles.productDescription}>
                                    {product.description}
                                  </p>
                                )}

                                {productIngredients.length > 0 && (
                                  <div className={styles.ingredientsList}>
                                    {productIngredients.map((ing) => (
                                      <span
                                        key={ing.id}
                                        className={`${styles.ingredientTag} ${
                                          ing.isSpecial
                                            ? styles.ingredientTagSpecial
                                            : styles.ingredientTagNormal
                                        }`}
                                      >
                                        {ing.isSpecial ? '⚠️ ' : ''}
                                        {ing.name}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className={styles.productRightSection}>
                              <div className={styles.productReorderButtons}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleMoveProduct(
                                      category.slug,
                                      pIndex,
                                      'up'
                                    )
                                  }
                                  disabled={prodUpDisabled}
                                  aria-label={`Sposta prodotto ${product.name} su`}
                                  className={`${styles.smallMoveButton} ${
                                    prodUpDisabled ? styles.disabledSmall : ''
                                  }`}
                                  title="Sposta prodotto su"
                                >
                                  ▲
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleMoveProduct(
                                      category.slug,
                                      pIndex,
                                      'down'
                                    )
                                  }
                                  disabled={prodDownDisabled}
                                  aria-label={`Sposta prodotto ${product.name} giù`}
                                  className={`${styles.smallMoveButton} ${
                                    prodDownDisabled ? styles.disabledSmall : ''
                                  }`}
                                  title="Sposta prodotto giù"
                                >
                                  ▼
                                </button>
                              </div>

                              <span className={styles.productPrice}>
                                € {formattedPrice}
                              </span>

                              <button
                                type="button"
                                onClick={() => void handleDeleteProduct(product.id)}
                                disabled={isDeletingThis}
                                aria-busy={isDeletingThis}
                                aria-label={`Elimina prodotto ${product.name}`}
                                className={styles.deleteButton}
                                title="Elimina prodotto"
                              >
                                {isDeletingThis ? '⏳' : '🗑️'}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}