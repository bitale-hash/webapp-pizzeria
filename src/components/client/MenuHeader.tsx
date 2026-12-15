//src/components/client/MenuHeader.tsx
'use client';

import React from 'react';
import styles from './MenuHeader.module.css';
import { useLanguage } from '../../context/LanguageContext';

interface MenuHeaderProps {
  title?: string;
  subtitle?: string;
  totalCartItemsCount: number;
  onOpenCart: () => void;
  cartButtonText?: string;
}

function normalizeCount(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.floor(num);
}

export default function MenuHeader({
  title,
  subtitle,
  totalCartItemsCount,
  onOpenCart,
  cartButtonText,
}: MenuHeaderProps) {
  const { t } = useLanguage();
  const safeCount = normalizeCount(totalCartItemsCount);
  const labelText = cartButtonText || t('cart');
  const unitText = safeCount === 1 ? t('cartItemSingular') : t('cartItemPlural');
  const ariaLabel =
    safeCount > 0
      ? t('cartCountAria', { label: labelText, count: safeCount, unit: unitText })
      : t('cartEmptyAria', { label: labelText });

  return (
    <header className={styles.headerFlex}>
      <div>
        {title && <h1 className={styles.title}>{title}</h1>}
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>

      <button
        type="button"
        onClick={onOpenCart}
        aria-label={ariaLabel}
        className={styles.cartButton}
      >
        <span className={styles.cartIcon} aria-hidden="true">
          🛒
        </span>
        <span>{labelText}</span>
        {safeCount > 0 && (
          <span className={styles.cartBadge}>{safeCount}</span>
        )}
      </button>
    </header>
  );
}