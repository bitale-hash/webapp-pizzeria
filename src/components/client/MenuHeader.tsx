// components/client/MenuHeader.tsx
'use client';

import React from 'react';
import styles from './MenuHeader.module.css';

interface MenuHeaderProps {
  title: string;
  subtitle: string;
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
  cartButtonText = 'Carrello',
}: MenuHeaderProps) {
  const safeCount = normalizeCount(totalCartItemsCount);
  const labelText = cartButtonText || 'Carrello';
  const ariaLabel =
    safeCount > 0
      ? `${labelText}, ${safeCount} ${safeCount === 1 ? 'articolo' : 'articoli'}`
      : `${labelText}, vuoto`;

  return (
    <header className={styles.headerFlex}>
      <div>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.subtitle}>{subtitle}</p>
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