'use client';

import React from 'react';
import styles from './AdminSettings.module.css';

interface Props {
  retentionDays: number;
  setRetentionDays: (val: number) => void;
}

export default function CompletedOrdersCleanupCard({
  retentionDays,
  setRetentionDays,
}: Props) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const parsed = Number(e.target.value);
    if (Number.isNaN(parsed)) {
      setRetentionDays(1);
      return;
    }
    setRetentionDays(Math.max(1, Math.min(1825, Math.floor(parsed))));
  };

  return (
    <div className={styles.cleanupCardBox}>
      <h3 className={styles.cleanupTitle}>
        🗑️ Pulizia Automatica Ordini Completati
      </h3>
      <p className={styles.cleanupDescription}>
        Imposta dopo quanti giorni gli ordini completati nello storico dovranno
        essere eliminati automaticamente dal database per liberare spazio.
      </p>

      <div className={styles.cleanupRow}>
        <label htmlFor="retention-days-input" className={styles.cleanupLabel}>
          Tempo di conservazione:
        </label>
        <input
          id="retention-days-input"
          type="number"
          min={1}
          max={1825}
          value={retentionDays}
          onChange={handleChange}
          className="input"
          style={{ width: '100px', textAlign: 'center' }}
        />
        <span className={styles.cleanupUnit}>giorni</span>
      </div>
    </div>
  );
}