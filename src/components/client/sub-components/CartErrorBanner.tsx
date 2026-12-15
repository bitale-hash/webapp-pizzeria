// components/client/sub-components/CartErrorBanner.tsx
'use client';

import React from 'react';
import { useLanguage } from '../../../context/LanguageContext';
import styles from '../Cart.module.css';

export interface CartErrorBannerProps {
  cartError: string | null | undefined;
  onClearError: () => void;
}

export default function CartErrorBanner({
  cartError,
  onClearError,
}: CartErrorBannerProps) {
  const { t } = useLanguage();
  const message = typeof cartError === 'string' ? cartError.trim() : '';
  if (!message) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`${styles.cartItemCard} ${styles.errorBannerContainer}`}
    >
      <div className={styles.errorBannerRow}>
        <div className={styles.errorBannerContent}>
          <span aria-hidden="true">⚠️</span>
          <p className={`${styles.cartItemNotes} ${styles.errorText}`}>
            {message}
          </p>
        </div>
        <button
          type="button"
          onClick={onClearError}
          aria-label={t('closeErrorAria')}
          className={`${styles.customCloseButton} ${styles.errorCloseBtn}`}
        >
          ✕
        </button>
      </div>
    </div>
  );
}