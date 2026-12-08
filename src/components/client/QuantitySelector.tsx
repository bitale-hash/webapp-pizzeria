// components/client/QuantitySelector.tsx
'use client';

import React from 'react';
import styles from './ProductCustomization.module.css';

interface Props {
  quantity: number;
  setQuantity: React.Dispatch<React.SetStateAction<number>>;
  maxQuantity?: number;
}

function normalizeMinOne(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 1) return 1;
  return Math.floor(num);
}

export default function QuantitySelector({
  quantity,
  setQuantity,
  maxQuantity,
}: Props) {
  const safeQuantity = normalizeMinOne(quantity);
  const hasMax =
    typeof maxQuantity === 'number' &&
    Number.isFinite(maxQuantity) &&
    maxQuantity >= 1;
  const safeMax = hasMax ? Math.floor(maxQuantity) : Infinity;

  const isMinusDisabled = safeQuantity <= 1;
  const isPlusDisabled = safeQuantity >= safeMax;

  const handleDecrement = () => {
    setQuantity((q) => {
      const current = normalizeMinOne(q);
      return Math.max(1, current - 1);
    });
  };

  const handleIncrement = () => {
    setQuantity((q) => {
      const current = normalizeMinOne(q);
      if (current >= safeMax) return current;
      return current + 1;
    });
  };

  return (
    <div className={styles.customQuantityBox}>
      <span className={styles.customQuantityLabel}>Quantità:</span>
      <div className={styles.customQuantityControls}>
        <button
          type="button"
          disabled={isMinusDisabled}
          aria-label="Riduci quantità"
          onClick={handleDecrement}
          className={styles.customQtyBtn}
        >
          -
        </button>
        <span
          className={styles.customQtyNumber}
          aria-live="polite"
          data-testid="quantity-value"
        >
          {safeQuantity}
        </span>
        <button
          type="button"
          disabled={isPlusDisabled}
          aria-label="Aumenta quantità"
          onClick={handleIncrement}
          className={styles.customQtyBtn}
        >
          +
        </button>
      </div>
    </div>
  );
}