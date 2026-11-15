'use client';

import React from 'react';
import styles from '../ClientHome.module.css';

interface Props {
  hasOnlyFixedTime: boolean;
  fixedMinutes: number;
  pickupTime: string;
  setPickupTime: (v: string) => void;
  availablePickupSlots: string[];
}

export default function PickupScheduleSection({
  hasOnlyFixedTime,
  fixedMinutes,
  pickupTime,
  setPickupTime,
  availablePickupSlots
}: Props) {
  const calculateTimeRange = (timeStr: string) => {
    if (!timeStr || timeStr === 'ASAP') return 'Orario in definizione';
    const [h, m] = timeStr.split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return timeStr;

    const startMins = h * 60 + m;
    const endMins = startMins + 15;

    const endH = Math.floor(endMins / 60) % 24;
    const endM = endMins % 60;

    const endTimeStr = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
    return `tra le ${timeStr} e le ${endTimeStr}`;
  };

  if (hasOnlyFixedTime) {
    return (
      <div className={`${styles.cartItemCard} ${styles.fixedTimeBanner}`}>
        <p className={styles.fixedTimeText}>
          ⚡ L'ordine sarà pronto tra {fixedMinutes} minut{fixedMinutes === 1 ? 'o' : 'i'}
        </p>
      </div>
    );
  }

  return (
    <div className={`${styles.customQuantityBox} ${styles.pickupSlotContainer}`}>
      <label className={`${styles.customLabel} ${styles.pickupSlotLabel}`}>
        🕒 Intervallo di Ritiro Previsto:
      </label>
      <select 
        value={pickupTime} 
        onChange={(e) => setPickupTime(e.target.value)}
        className={styles.customTextarea}
      >
        {availablePickupSlots && availablePickupSlots.length > 0 ? (
          availablePickupSlots.map((slot, index) => (
            <option key={`${slot}-${index}`} value={slot}>
              {calculateTimeRange(slot)} {index === 0 ? '⭐ (Primo disponibile)' : ''}
            </option>
          ))
        ) : (
          <option value="ASAP">Nessuno slot disponibile o locale chiuso</option>
        )}
      </select>
    </div>
  );
}