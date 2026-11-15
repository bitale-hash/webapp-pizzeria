'use client';

import React from 'react';
import styles from '../ClientHome.module.css';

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
          <p className={`${styles.cartItemNotes} ${styles.errorTextColor}`}>
            {cartError}
          </p>
        </div>
        <button 
          onClick={onClearError} 
          className={`${styles.customCloseButton} ${styles.errorCloseBtn}`}
        >
          ✕
        </button>
      </div>
    </div>
  );
}