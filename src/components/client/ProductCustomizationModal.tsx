//src/components/client/ProductCustomizationModal.tsx
'use client';

import React, { useEffect, useId } from 'react';
import { MenuItem } from '../../context/PizzeriaContext';
import { ProductPricingInfo } from './ProductCard';
import CustomizationExtrasList from './CustomizationExtrasList';
import QuantitySelector from './QuantitySelector';
import styles from './ProductCustomization.module.css';

export interface Extra {
  id: number;
  name: string;
  price: number;
}

interface Props {
  selectedProduct: MenuItem;
  pricing?: ProductPricingInfo;
  notes: string;
  setNotes: (v: string) => void;
  availableExtras: Extra[];
  selectedExtras: Extra[];
  handleToggleExtra: (extra: Extra) => void;
  quantity: number;
  setQuantity: React.Dispatch<React.SetStateAction<number>>;
  onClose: () => void;
  onConfirm: () => void;
  isConfirming?: boolean;
}

function toSafeNumber(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function toSafeId(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? Math.trunc(num) : 0;
}

export default function ProductCustomizationModal({
  selectedProduct,
  pricing,
  notes,
  setNotes,
  availableExtras,
  selectedExtras,
  handleToggleExtra,
  quantity,
  setQuantity,
  onClose,
  onConfirm,
  isConfirming = false,
}: Props) {
  const titleId = useId();
  const notesId = useId();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isConfirming) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, isConfirming]);

  const rawProductPrice = toSafeNumber(selectedProduct.price, 0);
  const hasDiscount = Boolean(
    pricing &&
      toSafeNumber(pricing.discountPercent, 0) > 0 &&
      toSafeNumber(pricing.finalPrice, rawProductPrice) <
        toSafeNumber(pricing.originalPrice, rawProductPrice)
  );

  const basePrice = pricing
    ? toSafeNumber(pricing.finalPrice, rawProductPrice)
    : rawProductPrice;
  const originalPrice = pricing
    ? toSafeNumber(pricing.originalPrice, basePrice)
    : basePrice;
  const discountPercent = pricing ? toSafeNumber(pricing.discountPercent, 0) : 0;

  const safeAvailableExtras: Extra[] = Array.isArray(availableExtras)
    ? availableExtras.map((item) => ({
        id: toSafeId(item?.id),
        name: String(item?.name ?? ''),
        price: toSafeNumber(item?.price, 0),
      }))
    : [];

  const safeSelectedExtras: Extra[] = Array.isArray(selectedExtras)
    ? selectedExtras.map((item) => ({
        id: toSafeId(item?.id),
        name: String(item?.name ?? ''),
        price: toSafeNumber(item?.price, 0),
      }))
    : [];

  const extrasTotal = safeSelectedExtras.reduce(
    (sum, item) => sum + toSafeNumber(item?.price, 0),
    0
  );
  const safeQuantity = Math.max(1, Math.floor(toSafeNumber(quantity, 1)));
  const currentItemTotal = (basePrice + extrasTotal) * safeQuantity;

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && !isConfirming) {
      onClose();
    }
  };

  return (
    <div
      className={styles.modalOverlay}
      onClick={handleBackdropClick}
      role="presentation"
    >
      <div
        className={styles.customModalCard}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        {/* Header con titolo e pulsante di chiusura */}
        <div className={styles.customModalHeader}>
          <div>
            <h2 id={titleId} className={styles.customModalTitle}>
              🍕 {selectedProduct.name}
            </h2>
            <p className={styles.customModalBasePrice}>
              Prezzo base:{' '}
              {hasDiscount ? (
                <>
                  <span className={styles.originalPriceStrike}>
                    € {originalPrice.toFixed(2)}
                  </span>
                  <strong>€ {basePrice.toFixed(2)}</strong> (-{discountPercent}%)
                </>
              ) : (
                <>€ {basePrice.toFixed(2)}</>
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={isConfirming}
            aria-label="Chiudi modale personalizzazione"
            onClick={onClose}
            className={styles.customCloseButton}
          >
            ✕
          </button>
        </div>

        {/* Note per la cucina */}
        <div className={styles.customSection}>
          <label htmlFor={notesId} className={styles.customLabel}>
            📝 Note speciali per la cucina:
          </label>
          <textarea
            id={notesId}
            value={notes}
            disabled={isConfirming}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Es. Ben cotta, senza origano, impasto ben lievitato..."
            className={styles.customTextarea}
            rows={2}
          />
        </div>

        {/* Lista degli ingredienti extra */}
        <CustomizationExtrasList
          availableExtras={safeAvailableExtras}
          selectedExtras={safeSelectedExtras}
          onToggleExtra={handleToggleExtra}
        />

        {/* Selezione quantità */}
        <QuantitySelector quantity={safeQuantity} setQuantity={setQuantity} />

        {/* Pulsanti d'azione */}
        <div className={styles.customActionButtonsRow}>
          <button
            type="button"
            disabled={isConfirming}
            onClick={onClose}
            className={styles.customSecondaryButton}
          >
            Annulla
          </button>
          <button
            type="button"
            disabled={isConfirming}
            aria-busy={isConfirming}
            onClick={onConfirm}
            className={styles.customPrimaryButton}
          >
            <span>{isConfirming ? 'Aggiunta...' : 'Aggiungi 🛒'}</span>
            <span>€ {currentItemTotal.toFixed(2)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}