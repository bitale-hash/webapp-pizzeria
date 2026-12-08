// components/ConfirmModal.tsx
'use client';

import React, { useEffect, useId } from 'react';
import styles from './ConfirmModal.module.css';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  itemsList?: string[];
  confirmText?: string;
  cancelText?: string;
  isLoading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  variant?: 'danger' | 'primary';
}

export default function ConfirmModal({
  isOpen,
  title,
  message,
  itemsList = [],
  confirmText = 'Conferma',
  cancelText = 'Annulla',
  isLoading = false,
  onConfirm,
  onClose,
  variant = 'primary',
}: ConfirmModalProps) {
  const headingId = useId();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isLoading) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;

  const variantClass =
    variant === 'danger' ? styles.confirmBtnDanger : styles.confirmBtnPrimary;
  const safeItems = Array.isArray(itemsList) ? itemsList : [];

  return (
    <div className={styles.overlay}>
      <div
        className={styles.modalCard}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
      >
        <h3 id={headingId} className={styles.title}>
          {title}
        </h3>
        <p className={styles.message}>{message}</p>

        {safeItems.length > 0 && (
          <ul className={styles.list}>
            {safeItems.map((item, index) => (
              <li key={`${item}-${index}`}>{item}</li>
            ))}
          </ul>
        )}

        <div className={styles.actions}>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className={styles.cancelBtn}
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`${styles.confirmBtn} ${variantClass}`}
          >
            {isLoading ? 'Operazione in corso...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}