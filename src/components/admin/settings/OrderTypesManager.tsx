// components/admin/settings/OrderTypesManager.tsx
'use client';

import React, { useState } from 'react';
import styles from './AdminSettings.module.css';

type ToggleOrderTypeField = 'enableCounterPickup' | 'enableTableService' | 'enableDelivery';

interface OrderTypesManagerProps {
  orderTypes: {
    enableCounterPickup: boolean;
    enableTableService: boolean;
    enableDelivery: boolean;
    tableServiceFee: number;
    deliveryFee: number;
    minDeliveryOrder: number;
    totalTables: number;
    maxDeliveryDistance: number;
  };
  onChange: (field: string, value: boolean | number) => void;
}

const TOGGLE_FIELDS: ToggleOrderTypeField[] = [
  'enableCounterPickup',
  'enableTableService',
  'enableDelivery',
];

export default function OrderTypesManager({ orderTypes, onChange }: OrderTypesManagerProps) {
  const [minActiveWarning, setMinActiveWarning] = useState<string | null>(null);

  const handleToggleOrderType = (field: ToggleOrderTypeField, nextChecked: boolean) => {
    if (!nextChecked) {
      const otherActiveCount = TOGGLE_FIELDS.filter(
        (key) => key !== field && Boolean(orderTypes[key])
      ).length;

      if (otherActiveCount === 0) {
        setMinActiveWarning(
          'Deve restare attivo almeno un tipo di ritiro o consegna.'
        );
        return;
      }
    }

    setMinActiveWarning(null);
    onChange(field, nextChecked);
  };

  return (
    <div className={styles.cleanupCardBox}>
      <h3 className={styles.cleanupTitle}>Gestione Tipi di Ritiro e Consegna</h3>
      <p className={styles.cleanupDescription}>
        Scegli quali opzioni di consegna rendere disponibili per i clienti all&apos;interno del carrello e imposta i relativi costi.
      </p>

      {minActiveWarning && (
        <p className={styles.validationErrorText} role="alert">
          {minActiveWarning}
        </p>
      )}

      <div className={styles.ovensListContainer}>
        {/* Opzione 1: Ritiro alla cassa / locale */}
        <div className={`${styles.ovenRow} ${styles.ovenRowColumn}`}>
          <div className={styles.flexRowBetween}>
            <div>
              <span className={styles.ovenTitle}>Ritiro alla Cassa / Locale</span>
              <p className={`${styles.cleanupDescription} ${styles.marginZeroTop}`}>
                Il cliente ritira direttamente al banco una volta pronto.
              </p>
            </div>
            <label className={`${styles.shiftLabel} ${styles.marginZero}`}>
              <input
                type="checkbox"
                className="checkboxInput"
                checked={orderTypes.enableCounterPickup}
                onChange={(e) => handleToggleOrderType('enableCounterPickup', e.target.checked)}
              />
              <span className={styles.cleanupLabel}>Abilitato</span>
            </label>
          </div>
        </div>

        {/* Opzione 2: Servizio al Tavolo */}
        <div className={`${styles.ovenRow} ${styles.ovenRowColumn}`}>
          <div className={styles.flexRowBetween}>
            <div>
              <span className={styles.ovenTitle}>Servizio al Tavolo (N. ...)</span>
              <p className={`${styles.cleanupDescription} ${styles.marginZeroTop}`}>
                Il cliente indica il numero del tavolo in cui si trova seduto.
              </p>
            </div>
            <label className={`${styles.shiftLabel} ${styles.marginZero}`}>
              <input
                type="checkbox"
                className="checkboxInput"
                checked={orderTypes.enableTableService}
                onChange={(e) => handleToggleOrderType('enableTableService', e.target.checked)}
              />
              <span className={styles.cleanupLabel}>Abilitato</span>
            </label>
          </div>

          {orderTypes.enableTableService && (
            <>
              <div className={styles.settingsDivider}>
                <span className={`${styles.cleanupDescription} ${styles.marginZero} ${styles.fontWeightMedium}`}>
                  Costo coperto a persona (€):
                </span>
                <input
                  type="number"
                  step="0.50"
                  min="0"
                  value={orderTypes.tableServiceFee ?? 0}
                  onChange={(e) => onChange('tableServiceFee', parseFloat(e.target.value) || 0)}
                  className="input"
                  style={{ width: '90px', padding: '0.3rem 0.5rem', textAlign: 'right' }}
                />
              </div>
              <div className={styles.settingsDivider}>
                <span className={`${styles.cleanupDescription} ${styles.marginZero} ${styles.fontWeightMedium}`}>
                  Numero Totale di Tavoli nel Locale:
                </span>
                <input
                  type="number"
                  className="input"
                  style={{ width: '90px', padding: '0.3rem 0.5rem', textAlign: 'right' }}
                  min="1"
                  value={orderTypes.totalTables ?? 20}
                  onChange={(e) => onChange('totalTables', parseInt(e.target.value, 10) || 1)}
                />
              </div>
            </>
          )}
        </div>

        {/* Opzione 3: Asporto / Consegna a Indirizzo */}
        <div className={`${styles.ovenRow} ${styles.ovenRowColumn}`}>
          <div className={styles.flexRowBetween}>
            <div>
              <span className={styles.ovenTitle}>Asporto / Consegna a Indirizzo</span>
              <p className={`${styles.cleanupDescription} ${styles.marginZeroTop}`}>
                Il cliente inserisce l&apos;indirizzo per ricevere l&apos;ordine a domicilio.
              </p>
            </div>
            <label className={`${styles.shiftLabel} ${styles.marginZero}`}>
              <input
                type="checkbox"
                className="checkboxInput"
                checked={orderTypes.enableDelivery}
                onChange={(e) => handleToggleOrderType('enableDelivery', e.target.checked)}
              />
              <span className={styles.cleanupLabel}>Abilitato</span>
            </label>
          </div>

          {orderTypes.enableDelivery && (
            <div className={styles.deliverySectionContainer}>
              {/* Costo del trasporto */}
              <div className={styles.flexRowBetween}>
                <span className={`${styles.cleanupDescription} ${styles.marginZero} ${styles.fontWeightMedium}`}>
                  Costo del trasporto / consegna (€):
                </span>
                <input
                  type="number"
                  step="0.50"
                  min="0"
                  value={orderTypes.deliveryFee ?? 0}
                  onChange={(e) => onChange('deliveryFee', parseFloat(e.target.value) || 0)}
                  className="input"
                  style={{ width: '90px', padding: '0.3rem 0.5rem', textAlign: 'right' }}
                />
              </div>

              {/* Spesa Minima */}
              <div className={styles.flexRowBetween}>
                <span className={`${styles.cleanupDescription} ${styles.marginZero} ${styles.fontWeightMedium}`}>
                  Spesa minima per la consegna (€):
                </span>
                <input
                  type="number"
                  step="1.00"
                  min="0"
                  value={orderTypes.minDeliveryOrder ?? 0}
                  onChange={(e) => onChange('minDeliveryOrder', parseFloat(e.target.value) || 0)}
                  className="input"
                  style={{ width: '90px', padding: '0.3rem 0.5rem', textAlign: 'right' }}
                />
              </div>

              {/* Distanza Massima Consegna (km) */}
              <div className={styles.flexRowBetween}>
                <span className={`${styles.cleanupDescription} ${styles.marginZero} ${styles.fontWeightMedium}`}>
                  Distanza massima consegna (km):
                </span>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={orderTypes.maxDeliveryDistance ?? 5}
                  onChange={(e) => onChange('maxDeliveryDistance', parseFloat(e.target.value) || 0)}
                  className="input"
                  style={{ width: '90px', padding: '0.3rem 0.5rem', textAlign: 'right' }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}