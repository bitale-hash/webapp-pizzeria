// components/admin/IngredientManager.tsx
'use client';

import React, { useState, useId, useCallback } from 'react';
import { usePizzeria } from '../../context/PizzeriaContext';
import ConfirmModal from '../ConfirmModal';
import styles from './IngredientManager.module.css';

interface IngredientItem {
  id: number;
  name: string;
  price: number;
  pricePerKg?: number;
  isSpecial?: boolean;
}

interface ModalConfigState {
  isOpen: boolean;
  title: string;
  message: string;
  itemsList: string[];
  onConfirm: () => void;
}

const INITIAL_MODAL_CONFIG: ModalConfigState = {
  isOpen: false,
  title: '',
  message: '',
  itemsList: [],
  onConfirm: () => {},
};

const HEADING_STYLE: React.CSSProperties = {
  fontSize: '1.25rem',
  marginBottom: '1rem',
};

function toSafeNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeAffectedItems(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      if (typeof entry === 'string') return entry;
      if (entry && typeof entry === 'object' && 'name' in entry) {
        return String((entry as { name?: unknown }).name ?? '');
      }
      return '';
    })
    .filter((label) => label.length > 0);
}

export default function IngredientManager() {
  const { ingredients, addIngredient, deleteIngredient, fetchMenu } =
    usePizzeria() as {
      ingredients: IngredientItem[];
      addIngredient: (
        name: string,
        price: number,
        pricePerKg: number,
        isSpecial: boolean
      ) => Promise<void>;
      deleteIngredient: (id: number) => Promise<void>;
      fetchMenu: () => Promise<void>;
    };

  const nameId = useId();
  const priceId = useId();
  const pricePerKgId = useId();
  const specialId = useId();

  const [newIngName, setNewIngName] = useState('');
  const [newIngPrice, setNewIngPrice] = useState('');
  const [newIngPricePerKg, setNewIngPricePerKg] = useState('');
  const [newIngIsSpecial, setNewIngIsSpecial] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const [modalConfig, setModalConfig] =
    useState<ModalConfigState>(INITIAL_MODAL_CONFIG);
  const [isDeleting, setIsDeleting] = useState(false);

  const safeIngredients = Array.isArray(ingredients) ? ingredients : [];

  const executeDelete = useCallback(
    async (id: number) => {
      setIsDeleting(true);
      try {
        await deleteIngredient(id);
        await fetchMenu();
        setModalConfig((prev) => ({ ...prev, isOpen: false }));
      } catch (error) {
        console.error("Errore durante l'eliminazione", error);
      } finally {
        setIsDeleting(false);
      }
    },
    [deleteIngredient, fetchMenu]
  );

  const handleOpenDeleteModal = useCallback(
    async (ing: { id: number; name: string }) => {
      try {
        const res = await fetch(
          `/api/ingredients/${ing.id}/affected-products`
        );
        const data = await res.json();
        const affectedProducts = normalizeAffectedItems(
          data?.products ?? data?.data ?? []
        );

        const message =
          affectedProducts.length > 0
            ? `ATTENZIONE: Eliminando l'ingrediente "${ing.name}", eliminerai interamente anche i seguenti prodotti collegati:`
            : `Sei sicuro di voler eliminare l'ingrediente "${ing.name}"?`;

        setModalConfig({
          isOpen: true,
          title: 'Conferma eliminazione',
          message,
          itemsList: affectedProducts,
          onConfirm: () => void executeDelete(ing.id),
        });
      } catch (error) {
        console.error(
          'Errore nel recupero dei prodotti collegati:',
          error
        );
        setModalConfig({
          isOpen: true,
          title: 'Conferma eliminazione',
          message: `ATTENZIONE: Eliminando l'ingrediente "${ing.name}", eliminerai interamente anche i prodotti collegati.`,
          itemsList: [],
          onConfirm: () => void executeDelete(ing.id),
        });
      }
    },
    [executeDelete]
  );

  const handleCreateIngredient = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmedName = newIngName.trim();
      const parsedPrice = Number.parseFloat(newIngPrice);
      const parsedPricePerKg = Number.parseFloat(newIngPricePerKg);

      if (!trimmedName || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
        return;
      }

      const safePricePerKg =
        Number.isFinite(parsedPricePerKg) && parsedPricePerKg >= 0
          ? parsedPricePerKg
          : 0;

      setIsCreating(true);
      try {
        await addIngredient(
          trimmedName,
          parsedPrice,
          safePricePerKg,
          newIngIsSpecial
        );
        setNewIngName('');
        setNewIngPrice('');
        setNewIngPricePerKg('');
        setNewIngIsSpecial(false);
      } finally {
        setIsCreating(false);
      }
    },
    [
      newIngName,
      newIngPrice,
      newIngPricePerKg,
      newIngIsSpecial,
      addIngredient,
    ]
  );

  const handleCloseModal = useCallback(() => {
    if (isDeleting) return;
    setModalConfig((prev) => ({ ...prev, isOpen: false }));
  }, [isDeleting]);

  return (
    <div className="section">
      <h2 className="title" style={HEADING_STYLE}>
        Gestione Ingredienti
      </h2>

      <form onSubmit={handleCreateIngredient} className="form">
        <div>
          <label htmlFor={nameId} className="label">
            Nome Ingrediente
          </label>
          <input
            id={nameId}
            type="text"
            placeholder="Nome Ingrediente"
            value={newIngName}
            onChange={(e) => setNewIngName(e.target.value)}
            className="input"
            required
          />
        </div>

        <div>
          <label htmlFor={priceId} className="label">
            Prezzo Extra (€)
          </label>
          <input
            id={priceId}
            type="number"
            step="0.05"
            min="0"
            placeholder="Prezzo Extra (€)"
            value={newIngPrice}
            onChange={(e) => setNewIngPrice(e.target.value)}
            className="input"
            required
          />
        </div>

        <div>
          <label htmlFor={pricePerKgId} className="label">
            Prezzo al Kg (€ / kg)
          </label>
          <input
            id={pricePerKgId}
            type="number"
            step="0.10"
            min="0"
            placeholder="Prezzo al Kg (€ / kg)"
            value={newIngPricePerKg}
            onChange={(e) => setNewIngPricePerKg(e.target.value)}
            className="input"
          />
        </div>

        <label htmlFor={specialId} className={styles.checkboxLabel}>
          <input
            id={specialId}
            type="checkbox"
            checked={newIngIsSpecial}
            onChange={(e) => setNewIngIsSpecial(e.target.checked)}
            className="checkboxInput"
          />
          ⚠️ Ingrediente Speciale / Allergene
        </label>

        <button
          type="submit"
          disabled={isCreating}
          aria-busy={isCreating}
          className="submitButton"
        >
          {isCreating ? 'Aggiunta in corso...' : 'Aggiungi Ingrediente 📦'}
        </button>
      </form>

      <div className={styles.ingredientsListContainer}>
        {safeIngredients.map((ing: IngredientItem) => {
          const priceVal = toSafeNumber(ing.price, 0);
          const pricePerKgVal = toSafeNumber(ing.pricePerKg, 0);

          return (
            <div
              key={ing.id}
              className={`${styles.ingredientItem} ${
                ing.isSpecial
                  ? styles.ingredientItemSpecial
                  : styles.ingredientItemNormal
              }`}
            >
              <span className={styles.ingredientText}>
                <strong>{ing.name}</strong>
                {` (€ ${priceVal.toFixed(2)})`}
                {pricePerKgVal > 0 &&
                  ` | Al Kg: € ${pricePerKgVal.toFixed(2)}`}
                {ing.isSpecial && ' ⚠️ [Speciale/Allergene]'}
              </span>
              <div className={styles.ingredientActions}>
                <button
                  type="button"
                  onClick={() => void handleOpenDeleteModal(ing)}
                  aria-label={`Elimina ingrediente ${ing.name}`}
                  className={styles.deleteButton}
                  title="Elimina ingrediente"
                >
                  🗑️
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmModal
        isOpen={modalConfig.isOpen}
        title={modalConfig.title}
        message={modalConfig.message}
        itemsList={modalConfig.itemsList}
        isLoading={isDeleting}
        onConfirm={modalConfig.onConfirm}
        onClose={handleCloseModal}
        variant="danger"
      />
    </div>
  );
}