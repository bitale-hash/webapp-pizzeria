//src/components/admin/ProductManager.tsx
'use client';

import React, { useState, useRef, useId, useCallback } from 'react';
import { usePizzeria } from '../../context/PizzeriaContext';
import styles from './ProductManager.module.css';

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const HEADING_STYLE: React.CSSProperties = {
  fontSize: '1.25rem',
  marginBottom: '1rem',
};

const ERROR_TEXT_STYLE: React.CSSProperties = {
  color: '#ef4444',
  fontSize: '0.875rem',
  marginTop: '0.25rem',
};

export default function ProductManager() {
  const { categories, ingredients, addProduct, fetchMenu } = usePizzeria();

  const categoryId = useId();
  const nameId = useId();
  const descId = useId();
  const priceId = useId();
  const fileId = useId();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [newProductName, setNewProductName] = useState('');
  const [newProductDesc, setNewProductDesc] = useState('');
  const [newProductPrice, setNewProductPrice] = useState('');
  const [newProductImageFile, setNewProductImageFile] = useState<File | null>(null);
  const [selectedIngredientIds, setSelectedIngredientIds] = useState<number[]>([]);
  const [newProductCategory, setNewProductCategory] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const safeCategories = Array.isArray(categories) ? categories : [];
  const safeIngredients = Array.isArray(ingredients) ? ingredients : [];

  const selectedCategoryObj = safeCategories.find(
    (cat) => cat.slug === newProductCategory
  );
  const categoryHasIngredients = selectedCategoryObj
    ? Boolean(selectedCategoryObj.hasIngredients)
    : false;

  const handleToggleProductIngredient = useCallback((id: number) => {
    setSelectedIngredientIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) {
        setNewProductImageFile(null);
        return;
      }

      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        setFormError(
          "L'immagine selezionata supera i 5 MB. Scegline una più leggera."
        );
        e.target.value = '';
        setNewProductImageFile(null);
        return;
      }

      setFormError(null);
      setNewProductImageFile(file);
    },
    []
  );

  const handleCreateProduct = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmedName = newProductName.trim();
      const parsedPrice = Number.parseFloat(newProductPrice);

      if (!trimmedName || !newProductCategory || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
        setFormError('Compila categoria, nome e un prezzo valido.');
        return;
      }

      setFormError(null);
      setIsSubmitting(true);

      try {
        await Promise.resolve(
          addProduct({
            category: newProductCategory,
            name: trimmedName,
            description: newProductDesc.trim(),
            price: parsedPrice,
            imageFile: newProductImageFile,
            ingredientIds: categoryHasIngredients ? selectedIngredientIds : [],
          })
        );

        setNewProductName('');
        setNewProductDesc('');
        setNewProductPrice('');
        setNewProductImageFile(null);
        setSelectedIngredientIds([]);

        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }

        await Promise.resolve(fetchMenu());
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      newProductName,
      newProductPrice,
      newProductCategory,
      newProductDesc,
      newProductImageFile,
      categoryHasIngredients,
      selectedIngredientIds,
      addProduct,
      fetchMenu,
    ]
  );

  return (
    <div className="section">
      <h2 className="title" style={HEADING_STYLE}>
        Aggiungi Prodotto
      </h2>

      <form onSubmit={handleCreateProduct} className="form">
        <div>
          <label htmlFor={categoryId} className="label">
            Categoria
          </label>
          <select
            id={categoryId}
            value={newProductCategory}
            onChange={(e) => {
              setNewProductCategory(e.target.value);
              setSelectedIngredientIds([]);
            }}
            className="select"
            required
          >
            <option value="" disabled>
              Seleziona Categoria
            </option>
            {safeCategories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name} {cat.hasIngredients ? '🍕' : '🥤'}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={nameId} className="label">
            Nome Prodotto
          </label>
          <input
            id={nameId}
            type="text"
            placeholder="Nome Prodotto (es. Margherita)"
            value={newProductName}
            onChange={(e) => setNewProductName(e.target.value)}
            className="input"
            required
          />
        </div>

        <div>
          <label htmlFor={descId} className="label">
            Descrizione
          </label>
          <input
            id={descId}
            type="text"
            placeholder="Descrizione"
            value={newProductDesc}
            onChange={(e) => setNewProductDesc(e.target.value)}
            className="input"
          />
        </div>

        <div>
          <label htmlFor={priceId} className="label">
            Prezzo (€)
          </label>
          <input
            id={priceId}
            type="number"
            step="0.10"
            min="0"
            placeholder="Prezzo (€)"
            value={newProductPrice}
            onChange={(e) => setNewProductPrice(e.target.value)}
            className="input"
            required
          />
        </div>

        <div>
          <label htmlFor={fileId} className="label">
            Foto Prodotto (opzionale):
          </label>
          <input
            id={fileId}
            ref={fileInputRef}
            type="file"
            accept="image/png, image/jpeg, image/jpg, image/webp"
            onChange={handleFileChange}
            className={styles.fileInput}
          />
        </div>

        <div
          className={`${styles.ingredientsSection} ${
            categoryHasIngredients
              ? styles.ingredientsSectionEnabled
              : styles.ingredientsSectionDisabled
          }`}
        >
          <span className={styles.ingredientsLabel}>
            {!categoryHasIngredients
              ? 'Non disponibile per questa categoria'
              : 'Seleziona ingredienti interni'}
          </span>

          <div className={styles.ingredientsList}>
            {safeIngredients.map((ing) => {
              const isSelected = selectedIngredientIds.includes(ing.id);
              const priceNum = Number(ing.price);
              const formattedPrice = Number.isFinite(priceNum)
                ? priceNum.toFixed(2)
                : '0.00';

              return (
                <button
                  key={ing.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleToggleProductIngredient(ing.id)}
                  className={`${styles.ingredientItem} ${
                    isSelected ? styles.ingredientSelected : ''
                  } ${ing.isSpecial ? styles.ingredientSpecial : ''}`}
                >
                  <span className={styles.ingredientText}>
                    {isSelected ? '✅ ' : '⬜ '} {ing.name} (€ {formattedPrice})
                    {ing.isSpecial && (
                      <span className={styles.specialBadge}>⚠️ [Speciale]</span>
                    )}
                  </span>
                  <span
                    className={ing.inStock ? styles.inStock : styles.outOfStock}
                  >
                    {ing.inStock ? 'Disponibile' : 'Esaurito'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {formError && (
          <p role="alert" style={ERROR_TEXT_STYLE}>
            {formError}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="submitButton"
        >
          {isSubmitting ? 'Creazione in corso...' : 'Crea Prodotto ➕'}
        </button>
      </form>
    </div>
  );
}