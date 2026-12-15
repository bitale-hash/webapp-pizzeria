// components/client/CustomizationExtrasList.tsx
'use client';

import React, { useId } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import styles from './ProductCustomization.module.css';

export interface Extra {
  id: number;
  name: string;
  price: number;
}

interface Props {
  availableExtras: Extra[];
  selectedExtras: Extra[];
  onToggleExtra: (extra: Extra) => void;
}

function toSafePrice(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

export default function CustomizationExtrasList({
  availableExtras,
  selectedExtras,
  onToggleExtra,
}: Props) {
  const { t } = useLanguage();
  const groupLabelId = useId();
  const safeAvailableExtras = Array.isArray(availableExtras)
    ? availableExtras.filter((item): item is Extra => Boolean(item))
    : [];
  const safeSelectedExtras = Array.isArray(selectedExtras)
    ? selectedExtras.filter((item): item is Extra => Boolean(item))
    : [];

  if (safeAvailableExtras.length === 0) return null;

  return (
    <div
      className={styles.customSection}
      role="group"
      aria-labelledby={groupLabelId}
    >
      <div id={groupLabelId} className={styles.customLabel}>
        {t('extrasLabel')}
      </div>
      <div className={styles.customExtrasScrollContainer}>
        {safeAvailableExtras.map((extra) => {
          const isSelected = safeSelectedExtras.some((e) => e.id === extra.id);
          const safePrice = toSafePrice(extra.price);

          return (
            <button
              key={extra.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onToggleExtra(extra)}
              className={`${styles.customExtraItem} ${
                isSelected
                  ? styles.customExtraSelected
                  : styles.customExtraNormal
              }`}
            >
              <span className={styles.customExtraNameText}>
                <span
                  className={styles.customBulletIndicator}
                  aria-hidden="true"
                >
                  {isSelected ? '●' : '○'}
                </span>{' '}
                {extra.name}
              </span>
              <span className={styles.customExtraPriceText}>
                + € {safePrice.toFixed(2)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}