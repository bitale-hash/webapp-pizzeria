// components/gestore/Pizzaiolo/PizzaioloHeader.tsx
import React from 'react';
import styles from './Pizzaiolo.module.css';

interface Props {
  activeCount: number;
  completedCount: number;
  showHistory: boolean;
  setShowHistory: (v: boolean) => void;
  onDelayAll: () => void;
  isDelaying?: boolean;
}

export default function PizzaioloHeader({
  activeCount,
  completedCount,
  showHistory,
  setShowHistory,
  onDelayAll,
  isDelaying = false,
}: Props) {
  const safeActiveCount = Number.isFinite(activeCount) ? Math.max(0, Math.floor(activeCount)) : 0;
  const safeCompletedCount = Number.isFinite(completedCount)
    ? Math.max(0, Math.floor(completedCount))
    : 0;
  const isDelayDisabled = isDelaying || safeActiveCount === 0;

  return (
    <header className={styles.header}>
      <h1 className={styles.title}>🍕 KDS Cucina - Gestione Ordini</h1>
      <div className={styles.headerActions}>
        <span className={styles.badge} aria-live="polite">
          Attivi: {safeActiveCount}
        </span>
        <span className={`${styles.badge} ${styles.badgeCompleted}`} aria-live="polite">
          Completati: {safeCompletedCount}
        </span>

        <button
          type="button"
          onClick={onDelayAll}
          disabled={isDelayDisabled}
          title={
            safeActiveCount === 0
              ? 'Nessun ordine attivo da posticipare'
              : 'Posticipa di 15 minuti tutti gli ordini attivi'
          }
          className={styles.delayAllButton}
        >
          {isDelaying ? '⏳ Aggiornamento...' : '⏱️ +15 min (Tutti)'}
        </button>

        <button
          type="button"
          onClick={() => setShowHistory(!showHistory)}
          aria-pressed={showHistory}
          className={styles.historyButton}
        >
          {showHistory ? 'Visualizza Attivi 📋' : 'Storico Completati 📜'}
        </button>
      </div>
    </header>
  );
}