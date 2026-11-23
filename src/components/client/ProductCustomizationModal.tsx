'use client';

import React from 'react';
import { MenuItem } from '../../context/PizzeriaContext';
import { ProductPricingInfo } from './ProductCard';
import CustomizationExtrasList from './CustomizationExtrasList';
import QuantitySelector from './QuantitySelector';
import styles from './ProductCustomization.module.css';

interface Extra {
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
}: Props) {
  const basePrice = pricing ? pricing.finalPrice : Number(selectedProduct.price);
  const hasDiscount = Boolean(
    pricing && pricing.discountPercent > 0 && pricing.finalPrice < pricing.originalPrice
  );

  const extrasTotal = selectedExtras.reduce((sum, item) => sum + item.price, 0);
  const currentItemTotal = (basePrice + extrasTotal) * quantity;

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.customModalCard}>

        {/* Header con titolo e pulsante di chiusura */}
        <div className={styles.customModalHeader}>
          <div>
            <h2 className={styles.customModalTitle}>
              🍕 {selectedProduct.name}
            </h2>
            <p className={styles.customModalBasePrice}>
              Prezzo base:{' '}
              {hasDiscount ? (
                <>
                  <span style={{ textDecoration: 'line-through', opacity: 0.65, marginRight: '6px' }}>
                    € {pricing!.originalPrice.toFixed(2)}
                  </span>
                  <strong>€ {basePrice.toFixed(2)}</strong> (-{pricing!.discountPercent}%)
                </>
              ) : (
                <>€ {basePrice.toFixed(2)}</>
              )}
            </p>
          </div>
          <button type="button" onClick={onClose} className={styles.customCloseButton}>
            ✕
          </button>
        </div>

        {/* Note per la cucina */}
        <div className={styles.customSection}>
          <label className={styles.customLabel}>
            📝 Note speciali per la cucina:
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Es. Ben cotta, senza origano, impasto ben lievitato..."
            className={styles.customTextarea}
            rows={2}
          />
        </div>

        {/* Lista degli ingredienti extra */}
        <CustomizationExtrasList
          availableExtras={availableExtras}
          selectedExtras={selectedExtras}
          onToggleExtra={handleToggleExtra}
        />

        {/* Selezione quantità */}
        <QuantitySelector
          quantity={quantity}
          setQuantity={setQuantity}
        />

        {/* Pulsanti d'azione */}
        <div className={styles.customActionButtonsRow}>
          <button type="button" onClick={onClose} className={styles.customSecondaryButton}>
            Annulla
          </button>
          <button type="button" onClick={onConfirm} className={styles.customPrimaryButton}>
            <span>Aggiungi 🛒</span>
            <span>€ {currentItemTotal.toFixed(2)}</span>
          </button>
        </div>

      </div>
    </div>
  );
}