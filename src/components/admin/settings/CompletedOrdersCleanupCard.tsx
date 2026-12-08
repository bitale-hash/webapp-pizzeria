//src/components/admin/settings/CompletedOrdersCleanupCard.tsx
"use client";

import React, { useCallback, useId } from "react";
import styles from "./AdminSettings.module.css";

const MIN_RETENTION_DAYS = 1;
const MAX_RETENTION_DAYS = 1825;
const RETENTION_INPUT_STYLE: React.CSSProperties = {
  width: "100px",
  textAlign: "center",
};

interface Props {
  retentionDays: number;
  setRetentionDays: (val: number) => void;
}

export function clampRetentionDays(rawValue: string): number {
  const trimmed = rawValue.trim();
  if (!trimmed) return MIN_RETENTION_DAYS;
  const parsed = Number(trimmed);
  if (Number.isNaN(parsed) || !Number.isFinite(parsed)) {
    return MIN_RETENTION_DAYS;
  }
  return Math.max(
    MIN_RETENTION_DAYS,
    Math.min(MAX_RETENTION_DAYS, Math.floor(parsed))
  );
}

export default function CompletedOrdersCleanupCard({
  retentionDays,
  setRetentionDays,
}: Props) {
  const inputId = useId();

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setRetentionDays(clampRetentionDays(e.target.value));
    },
    [setRetentionDays]
  );

  return (
    <div className={styles.cleanupCardBox}>
      <h3 className={styles.cleanupTitle}>
        Pulizia Automatica Ordini Completati
      </h3>
      <p className={styles.cleanupDescription}>
        Imposta dopo quanti giorni gli ordini completati nello storico dovranno
        essere eliminati automaticamente dal database per liberare spazio.
      </p>

      <div className={styles.cleanupRow}>
        <label htmlFor={inputId} className={styles.cleanupLabel}>
          Tempo di conservazione:
        </label>
        <input
          id={inputId}
          type="number"
          min={MIN_RETENTION_DAYS}
          max={MAX_RETENTION_DAYS}
          value={retentionDays}
          onChange={handleChange}
          className="input"
          style={RETENTION_INPUT_STYLE}
        />
        <span className={styles.cleanupUnit}>giorni</span>
      </div>
    </div>
  );
}