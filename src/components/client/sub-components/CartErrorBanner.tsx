// components/client/sub-components/CartErrorBanner.tsx
'use client';

import React from 'react';
import styles from '../Cart.module.css';

interface Props {
  cartError: string | null;
  onClearError: () => void;
}

export default function CartErrorBanner({ cartError, onClearError }: Props) {
  if (!cartError) return null;

  return (
    <div className={`${styles.cartItemCard} ${styles.errorBannerContainer}`}>
      <div className={styles.errorBannerRow}>
        <div className={styles.errorBannerContent}>
          <span>⚠️</span>
          <p className={`${styles.cartItemNotes} ${styles.errorText}`}>
            {cartError}
          </p>
        </div>
        <button 
          type="button"
          onClick={onClearError} 
          className={`${styles.customCloseButton} ${styles.errorCloseBtn}`}
        >
          ✕
        </button>
      </div>
    </div>
  );
}