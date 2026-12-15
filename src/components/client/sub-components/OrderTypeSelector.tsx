// components/client/sub-components/OrderTypeSelector.tsx
'use client';

import React, { useState, useEffect, useId } from 'react';
import { useLanguage } from '../../../context/LanguageContext';
import styles from './CheckoutSchedule.module.css';

interface OrderTypeSelectorProps {
  selectedType: string;
  onSelectType: (type: string) => void;
  additionalInfo: { tableNumber: string; deliveryAddress: string };
  onInfoChange: (field: string, value: string) => void;
}

interface EnabledOrderTypes {
  counter: boolean;
  table: boolean;
  delivery: boolean;
}

function getFallbackOrderType(
  currentType: string,
  enabled: EnabledOrderTypes
): string | null {
  if (currentType === 'counter' && enabled.counter) return 'counter';
  if (currentType === 'table' && enabled.table) return 'table';
  if (currentType === 'delivery' && enabled.delivery) return 'delivery';

  if (enabled.counter) return 'counter';
  if (enabled.table) return 'table';
  if (enabled.delivery) return 'delivery';

  return null;
}

export default function OrderTypeSelector({
  selectedType,
  onSelectType,
  additionalInfo,
  onInfoChange,
}: OrderTypeSelectorProps) {
  const { t } = useLanguage();
  const titleId = useId();
  const tableInputId = useId();
  const addressInputId = useId();

  const [enabledTypes, setEnabledTypes] = useState<EnabledOrderTypes>({
    counter: true,
    table: true,
    delivery: true,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function fetchSettings() {
      try {
        const res = await fetch('/api/settings');
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();

        if (!cancelled && data?.success && data.settings) {
          const s = data.settings;

          let counter = true;
          let table = true;
          let delivery = true;

          if (s.order_types_config) {
            try {
              const parsedConfig = JSON.parse(s.order_types_config);
              counter =
                typeof parsedConfig?.enableCounterPickup === 'boolean'
                  ? parsedConfig.enableCounterPickup
                  : true;
              table =
                typeof parsedConfig?.enableTableService === 'boolean'
                  ? parsedConfig.enableTableService
                  : true;
              delivery =
                typeof parsedConfig?.enableDelivery === 'boolean'
                  ? parsedConfig.enableDelivery
                  : true;
            } catch (e) {
              console.error(
                'Errore parsing order_types_config nel selettore',
                e
              );
            }
          } else {
            counter = s.enable_counter_pickup !== 'false';
            table = s.enable_table_service !== 'false';
            delivery = s.enable_delivery !== 'false';
          }

          setEnabledTypes({ counter, table, delivery });
        }
      } catch (error) {
        console.error('Errore caricamento opzioni di ritiro:', error);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetchSettings();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (loading) return;
    const fallback = getFallbackOrderType(selectedType, enabledTypes);
    if (fallback && fallback !== selectedType) {
      onSelectType(fallback);
    }
  }, [loading, selectedType, enabledTypes, onSelectType]);

  if (loading) {
    return (
      <div className={styles.loadingText} role="status" aria-live="polite">
        {t('loadingDeliveryOptions')}
      </div>
    );
  }

  const hasAnyEnabled =
    enabledTypes.counter || enabledTypes.table || enabledTypes.delivery;

  return (
    <div className={styles.selectorBox}>
      <div id={titleId} className={styles.selectorTitle}>
        {t('orderTypeTitle')}
      </div>

      {!hasAnyEnabled ? (
        <p className={styles.loadingText} role="alert">
          {t('noOrderTypesAvailable')}
        </p>
      ) : (
        <div
          className={styles.optionsList}
          role="radiogroup"
          aria-labelledby={titleId}
        >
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
                <span className={styles.optionTitle}>{t('counterTitle')}</span>
                <p className={styles.optionDesc}>{t('counterDesc')}</p>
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
                <span className={styles.optionTitle}>{t('tableTitle')}</span>
                <p className={styles.optionDesc}>{t('tableDesc')}</p>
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
                <span className={styles.optionTitle}>{t('deliveryTitle')}</span>
                <p className={styles.optionDesc}>{t('deliveryDesc')}</p>
              </div>
            </label>
          )}
        </div>
      )}

      {selectedType === 'table' && enabledTypes.table && (
        <div className={styles.dynamicFieldGroup}>
          <label htmlFor={tableInputId} className={styles.dynamicFieldLabel}>
            {t('tableNumberLabel')}
          </label>
          <input
            id={tableInputId}
            type="text"
            placeholder={t('tableNumberPlaceholder')}
            value={additionalInfo?.tableNumber || ''}
            onChange={(e) => onInfoChange('tableNumber', e.target.value)}
            required
            className={styles.dynamicFieldInput}
          />
        </div>
      )}

      {selectedType === 'delivery' && enabledTypes.delivery && (
        <div className={styles.dynamicFieldGroup}>
          <label htmlFor={addressInputId} className={styles.dynamicFieldLabel}>
            {t('deliveryAddressLabel')}
          </label>
          <input
            id={addressInputId}
            type="text"
            placeholder={t('deliveryAddressPlaceholder')}
            value={additionalInfo?.deliveryAddress || ''}
            onChange={(e) => onInfoChange('deliveryAddress', e.target.value)}
            required
            className={styles.dynamicFieldInput}
          />
        </div>
      )}
    </div>
  );
}