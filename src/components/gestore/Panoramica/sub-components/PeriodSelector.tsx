// components/gestore/Panoramica/sub-components/PeriodSelector.tsx
import React from 'react';
import styles from './PeriodSelector.module.css';

export type PeriodId = '1month' | '3months' | '6months' | 'year';

interface PeriodOption {
  id: PeriodId;
  label: string;
}

interface PeriodSelectorProps {
  selectedPeriod: string;
  onSelectPeriod: (period: PeriodId) => void;
}

const PERIODS: PeriodOption[] = [
  { id: '1month', label: 'Ultimo Mese' },
  { id: '3months', label: 'Ultimi 3 Mesi' },
  { id: '6months', label: 'Ultimi 6 Mesi' },
  { id: 'year', label: 'Ultimo Anno' },
];

export default function PeriodSelector({
  selectedPeriod,
  onSelectPeriod,
}: PeriodSelectorProps) {
  return (
    <div
      className={styles.periodSelectorContainer}
      role="group"
      aria-label="Seleziona periodo temporale"
    >
      {PERIODS.map((p) => {
        const isActive = selectedPeriod === p.id;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelectPeriod(p.id)}
            aria-pressed={isActive}
            className={`${styles.periodTabBtn} ${
              isActive ? styles.periodTabBtnActive : ''
            }`}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}