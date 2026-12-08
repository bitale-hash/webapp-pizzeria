// components/client/sub-components/PickupScheduleSection.tsx
'use client';

import React, { useId } from 'react';
import styles from './CheckoutSchedule.module.css';

interface Props {
  hasOnlyFixedTime: boolean;
  fixedMinutes: number;
  pickupTime: string;
  setPickupTime: (v: string) => void;
  availablePickupSlots: string[];
}

function toSafeMinutes(value: unknown, fallback = 1): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 1) return fallback;
  return Math.floor(num);
}

function calculateTimeRange(timeStr: string): string {
  if (!timeStr || timeStr === 'ASAP') return 'Orario in definizione';

  const parts = timeStr.split(':').map(Number);
  const h = parts[0];
  const m = parts[1];

  if (
    parts.length < 2 ||
    !Number.isFinite(h) ||
    !Number.isFinite(m) ||
    h < 0 ||
    h > 23 ||
    m < 0 ||
    m > 59
  ) {
    return timeStr;
  }

  const startMins = h * 60 + m;
  const endMins = startMins + 15;

  const endH = Math.floor(endMins / 60) % 24;
  const endM = endMins % 60;

  const endTimeStr = `${String(endH).padStart(2, '0')}:${String(endM).padStart(
    2,
    '0'
  )}`;
  return `tra le ${timeStr} e le ${endTimeStr}`;
}

export default function PickupScheduleSection({
  hasOnlyFixedTime,
  fixedMinutes,
  pickupTime,
  setPickupTime,
  availablePickupSlots,
}: Props) {
  const selectId = useId();
  const safeFixedMinutes = toSafeMinutes(fixedMinutes, 1);
  const safeSlots = Array.isArray(availablePickupSlots)
    ? availablePickupSlots.filter(
        (slot): slot is string => typeof slot === 'string' && slot.trim().length > 0
      )
    : [];

  if (hasOnlyFixedTime) {
    return (
      <div className={styles.fixedTimeBanner} role="status" aria-live="polite">
        <p className={styles.fixedTimeText}>
          <span aria-hidden="true">⚡</span> L&apos;ordine sarà pronto tra{' '}
          {safeFixedMinutes} minut{safeFixedMinutes === 1 ? 'o' : 'i'}
        </p>
      </div>
    );
  }

  const selectedValue =
    pickupTime && pickupTime.trim().length > 0
      ? pickupTime
      : safeSlots.length > 0
      ? safeSlots[0]
      : 'ASAP';

  return (
    <div className={styles.pickupSlotContainer}>
      <label htmlFor={selectId} className={styles.pickupSlotLabel}>
        <span aria-hidden="true">🕒</span> Intervallo di Ritiro Previsto:
      </label>
      <select
        id={selectId}
        value={selectedValue}
        onChange={(e) => setPickupTime(e.target.value)}
        className={styles.slotSelect}
      >
        {safeSlots.length > 0 ? (
          safeSlots.map((slot, index) => (
            <option key={`${slot}-${index}`} value={slot}>
              {calculateTimeRange(slot)}
              {index === 0 ? ' ⭐ (Primo disponibile)' : ''}
            </option>
          ))
        ) : (
          <option value="ASAP">
            Nessuno slot disponibile o locale chiuso
          </option>
        )}
      </select>
    </div>
  );
}