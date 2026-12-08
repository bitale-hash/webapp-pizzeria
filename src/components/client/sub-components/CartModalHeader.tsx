//src/components/client/sub-components/CartModalHeader.tsx
'use client';
 
import styles from '../Cart.module.css';

interface CartModalHeaderProps {
  titleId: string;
  isSubmitting: boolean;
  onClose: () => void;
}

export default function CartModalHeader({
  titleId,
  isSubmitting,
  onClose,
}: CartModalHeaderProps) {
  const safeIsSubmitting = Boolean(isSubmitting);
  const headingId = titleId && titleId.trim() ? titleId : 'cart-modal-title';

  return (
    <div className={styles.customModalHeader}>
      <h2 id={headingId} className={styles.customModalTitle}>
        <span aria-hidden="true">🛒</span> Il Tuo Carrello
      </h2>
      <button
        type="button"
        disabled={safeIsSubmitting}
        aria-busy={safeIsSubmitting}
        aria-label="Chiudi carrello"
        onClick={onClose}
        className={styles.customCloseButton}
      >
        <span aria-hidden="true">✕</span>
      </button>
    </div>
  );
}