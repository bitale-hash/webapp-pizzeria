// components/client/sub-components/OrderTypeSelector.tsx
'use client';

import { useState, useEffect } from 'react';
import styles from './CheckoutSchedule.module.css';

interface OrderTypeSelectorProps {
  selectedType: string;
  onSelectType: (type: string) => void;
  additionalInfo: { tableNumber: string; deliveryAddress: string };
  onInfoChange: (field: string, value: string) => void;
}

export default function OrderTypeSelector({
  selectedType,
  onSelectType,
  additionalInfo,
  onInfoChange,
}: OrderTypeSelectorProps) {
  const [enabledTypes, setEnabledTypes] = useState({
    counter: true,
    table: true,
    delivery: true,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchSettings() {
      try {
        const res = await fetch('/api/settings');
        const data = await res.json();
        if (data.success && data.settings) {
          const s = data.settings;
          
          let counter = true;
          let table = true;
          let delivery = true;

          if (s.order_types_config) {
            try {
              const parsedConfig = JSON.parse(s.order_types_config);
              counter = parsedConfig.enableCounterPickup ?? true;
              table = parsedConfig.enableTableService ?? true;
              delivery = parsedConfig.enableDelivery ?? true;
            } catch (e) {
              console.error('Errore parsing order_types_config nel selettore', e);
            }
          } else {
            counter = s.enable_counter_pickup !== 'false';
            table = s.enable_table_service !== 'false';
            delivery = s.enable_delivery !== 'false';
          }

          setEnabledTypes({
            counter,
            table,
            delivery,
          });

          if (selectedType === 'counter' && !counter) {
            if (table) onSelectType('table');
            else if (delivery) onSelectType('delivery');
          } else if (selectedType === 'table' && !table) {
            if (counter) onSelectType('counter');
            else if (delivery) onSelectType('delivery');
          } else if (selectedType === 'delivery' && !delivery) {
            if (counter) onSelectType('counter');
            else if (table) onSelectType('table');
          }
        }
      } catch (error) {
        console.error('Errore caricamento opzioni di ritiro:', error);
      } finally {
        setLoading(false);
      }
    }
    fetchSettings();
  }, [selectedType, onSelectType]);

  if (loading) {
    return <div className={styles.loadingText}>Caricamento opzioni di consegna...</div>;
  }

  return (
    <div className={styles.selectorBox}>
      <label className={styles.selectorTitle}>
        Modalità di Ritiro / Consegna
      </label>

      <div className={styles.optionsList}>
        {enabledTypes.counter && (
          <label className={styles.optionLabel}>
            <input
              type="radio"
              name="orderType"
              value="counter"
              checked={selectedType === 'counter'}
              onChange={() => onSelectType('counter')}
              className={styles.radioInput}
            />
            <div>
              <span className={styles.optionTitle}>Ritiro alla Cassa / Locale</span>
              <p className={styles.optionDesc}>Ritira direttamente al banco</p>
            </div>
          </label>
        )}

        {enabledTypes.table && (
          <label className={styles.optionLabel}>
            <input
              type="radio"
              name="orderType"
              value="table"
              checked={selectedType === 'table'}
              onChange={() => onSelectType('table')}
              className={styles.radioInput}
            />
            <div>
              <span className={styles.optionTitle}>Servizio al Tavolo</span>
              <p className={styles.optionDesc}>Servito direttamente al tuo tavolo</p>
            </div>
          </label>
        )}

        {enabledTypes.delivery && (
          <label className={styles.optionLabel}>
            <input
              type="radio"
              name="orderType"
              value="delivery"
              checked={selectedType === 'delivery'}
              onChange={() => onSelectType('delivery')}
              className={styles.radioInput}
            />
            <div>
              <span className={styles.optionTitle}>Asporto / Consegna a Indirizzo</span>
              <p className={styles.optionDesc}>Ricevi comodamente a casa</p>
            </div>
          </label>
        )}
      </div>

      {selectedType === 'table' && enabledTypes.table && (
        <div className={styles.dynamicFieldGroup}>
          <label className={styles.dynamicFieldLabel}>
            Numero Tavolo *
          </label>
          <input
            type="text"
            placeholder="Es. Tavolo 12"
            value={additionalInfo.tableNumber}
            onChange={(e) => onInfoChange('tableNumber', e.target.value)}
            required
            className={styles.dynamicFieldInput}
          />
        </div>
      )}

      {selectedType === 'delivery' && enabledTypes.delivery && (
        <div className={styles.dynamicFieldGroup}>
          <label className={styles.dynamicFieldLabel}>
            Indirizzo di Consegna *
          </label>
          <input
            type="text"
            placeholder="Via Roma 10, Interno 3..."
            value={additionalInfo.deliveryAddress}
            onChange={(e) => onInfoChange('deliveryAddress', e.target.value)}
            required
            className={styles.dynamicFieldInput}
          />
        </div>
      )}
    </div>
  );
}