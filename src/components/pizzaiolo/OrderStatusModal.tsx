// components/pizzaiolo/OrderStatusModal.tsx
'use client';

import React, { useEffect, useId } from 'react';
import styles from './Pizzaiolo.module.css';

export type OrderTargetStatus = 'baking' | 'ready' | 'delivering' | 'completed' | null;

interface Props {
  isOpen: boolean;
  targetStatus: OrderTargetStatus;
  onClose: () => void;
  onConfirm: () => void;
  isConfirming?: boolean;
}

interface StatusModalCopy {
  title: string;
  description: string;
  buttonClass: string;
}

function getStatusModalCopy(targetStatus: OrderTargetStatus): StatusModalCopy {
  switch (targetStatus) {
    case 'baking':
      return {
        title: '🔥 Infornare Ordine?',
        description: 'Confermi che le pizze sono nel forno?',
        buttonClass: styles.btnBaking,
      };
    case 'ready':
      return {
        title: '✅ Ordine Pronto?',
        description:
          "Confermi che l'ordine è pronto per il ritiro e da inviare allo storico?",
        buttonClass: styles.btnReady,
      };
    case 'delivering':
      return {
        title: '🛵 Inviare in Consegna?',
        description: "Confermi che l'ordine è in carico al corriere?",
        buttonClass: styles.btnReady,
      };
    case 'completed':
      return {
        title: '🏁 Completare Ordine?',
        description: "Confermi che l'ordine è stato completato?",
        buttonClass: styles.btnReady,
      };
    default:
      return {
        title: '🔄 Aggiornare Stato Ordine?',
        description: "Confermi l'aggiornamento dello stato dell'ordine?",
        buttonClass: styles.btnReady,
      };
  }
}

export default function OrderStatusModal({
  isOpen,
  targetStatus,
  onClose,
  onConfirm,
  isConfirming = false,
}: Props) {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isConfirming) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isConfirming, onClose]);

  if (!isOpen) return null;

  const { title, description, buttonClass } = getStatusModalCopy(targetStatus);

  return (
    <div className={styles.modalOverlay}>
      <div
        className={styles.modalCard}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <h3 id={titleId} className={styles.modalTitleText}>
          {title}
        </h3>
        <p className={styles.modalDescText}>{description}</p>
        <div className={styles.modalButtonsRow}>
          <button
            type="button"
            onClick={onClose}
            disabled={isConfirming}
            className={styles.modalCancelBtn}
          >
            Annulla
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isConfirming}
            className={`${styles.modalConfirmBtn} ${buttonClass}`}
          >
            {isConfirming ? 'Aggiornamento...' : 'Conferma'}
          </button>
        </div>
      </div>
    </div>
  );
}