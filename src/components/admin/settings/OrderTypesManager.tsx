// components/admin/settings/OrderTypesManager.tsx
"use client";

import React, { useCallback, useId, useState } from "react";
import styles from "./AdminSettings.module.css";

type ToggleOrderTypeField =
  | "enableCounterPickup"
  | "enableTableService"
  | "enableDelivery";

export interface OrderTypesConfig {
  enableCounterPickup: boolean;
  enableTableService: boolean;
  enableDelivery: boolean;
  tableServiceFee: number;
  deliveryFee: number;
  minDeliveryOrder: number;
  totalTables: number;
  maxDeliveryDistance: number;
}

interface OrderTypesManagerProps {
  orderTypes: OrderTypesConfig;
  onChange: (field: string, value: boolean | number) => void;
}

const TOGGLE_FIELDS: ReadonlyArray<ToggleOrderTypeField> = [
  "enableCounterPickup",
  "enableTableService",
  "enableDelivery",
];

const NUMERIC_INPUT_STYLE: React.CSSProperties = {
  width: "90px",
  padding: "0.3rem 0.5rem",
  textAlign: "right",
};

function parseNonNegativeFloat(raw: string, fallback = 0): number {
  const parsed = Number.parseFloat(raw);
  if (Number.isNaN(parsed)) return fallback;
  return Math.max(0, parsed);
}

function parsePositiveTables(raw: string, fallback = 20): number {
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.max(1, parsed);
}

export default function OrderTypesManager({
  orderTypes,
  onChange,
}: OrderTypesManagerProps) {
  const counterToggleId = useId();
  const tableToggleId = useId();
  const tableFeeId = useId();
  const totalTablesId = useId();
  const deliveryToggleId = useId();
  const deliveryFeeId = useId();
  const minDeliveryOrderId = useId();
  const maxDeliveryDistanceId = useId();

  const [minActiveWarning, setMinActiveWarning] = useState<string | null>(null);

  const handleToggleOrderType = useCallback(
    (field: ToggleOrderTypeField, nextChecked: boolean) => {
      if (!nextChecked) {
        const otherActiveCount = TOGGLE_FIELDS.filter(
          (key) => key !== field && Boolean(orderTypes[key])
        ).length;

        if (otherActiveCount === 0) {
          setMinActiveWarning(
            "Deve restare attivo almeno un tipo di ritiro o consegna."
          );
          return;
        }
      }

      setMinActiveWarning(null);
      onChange(field, nextChecked);
    },
    [orderTypes, onChange]
  );

  return (
    <div className={styles.cleanupCardBox}>
      <h3 className={styles.cleanupTitle}>
        Gestione Tipi di Ritiro e Consegna
      </h3>
      <p className={styles.cleanupDescription}>
        Scegli quali opzioni di consegna rendere disponibili per i clienti
        all&apos;interno del carrello e imposta i relativi costi.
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
              <span className={styles.ovenTitle}>
                Ritiro alla Cassa / Locale
              </span>
              <p
                className={`${styles.cleanupDescription} ${styles.marginZeroTop}`}
              >
                Il cliente ritira direttamente al banco una volta pronto.
              </p>
            </div>
            <label
              htmlFor={counterToggleId}
              className={`${styles.shiftLabel} ${styles.marginZero}`}
            >
              <input
                id={counterToggleId}
                type="checkbox"
                className="checkboxInput"
                checked={orderTypes.enableCounterPickup}
                onChange={(e) =>
                  handleToggleOrderType("enableCounterPickup", e.target.checked)
                }
              />
              <span className={styles.cleanupLabel}>Abilitato</span>
            </label>
          </div>
        </div>

        {/* Opzione 2: Servizio al Tavolo */}
        <div className={`${styles.ovenRow} ${styles.ovenRowColumn}`}>
          <div className={styles.flexRowBetween}>
            <div>
              <span className={styles.ovenTitle}>Servizio al Tavolo</span>
              <p
                className={`${styles.cleanupDescription} ${styles.marginZeroTop}`}
              >
                Il cliente indica il numero del tavolo in cui si trova seduto.
              </p>
            </div>
            <label
              htmlFor={tableToggleId}
              className={`${styles.shiftLabel} ${styles.marginZero}`}
            >
              <input
                id={tableToggleId}
                type="checkbox"
                className="checkboxInput"
                checked={orderTypes.enableTableService}
                onChange={(e) =>
                  handleToggleOrderType("enableTableService", e.target.checked)
                }
              />
              <span className={styles.cleanupLabel}>Abilitato</span>
            </label>
          </div>

          {orderTypes.enableTableService && (
            <>
              <div className={styles.settingsDivider}>
                <label
                  htmlFor={tableFeeId}
                  className={`${styles.cleanupDescription} ${styles.marginZero} ${styles.fontWeightMedium}`}
                >
                  Costo coperto a persona (€):
                </label>
                <input
                  id={tableFeeId}
                  type="number"
                  step="0.50"
                  min="0"
                  value={orderTypes.tableServiceFee ?? 0}
                  onChange={(e) =>
                    onChange(
                      "tableServiceFee",
                      parseNonNegativeFloat(e.target.value, 0)
                    )
                  }
                  className="input"
                  style={NUMERIC_INPUT_STYLE}
                />
              </div>
              <div className={styles.settingsDivider}>
                <label
                  htmlFor={totalTablesId}
                  className={`${styles.cleanupDescription} ${styles.marginZero} ${styles.fontWeightMedium}`}
                >
                  Numero Totale di Tavoli nel Locale:
                </label>
                <input
                  id={totalTablesId}
                  type="number"
                  className="input"
                  style={NUMERIC_INPUT_STYLE}
                  min="1"
                  value={orderTypes.totalTables ?? 20}
                  onChange={(e) =>
                    onChange(
                      "totalTables",
                      parsePositiveTables(e.target.value, 20)
                    )
                  }
                />
              </div>
            </>
          )}
        </div>

        {/* Opzione 3: Asporto / Consegna a Indirizzo */}
        <div className={`${styles.ovenRow} ${styles.ovenRowColumn}`}>
          <div className={styles.flexRowBetween}>
            <div>
              <span className={styles.ovenTitle}>
                Asporto / Consegna a Indirizzo
              </span>
              <p
                className={`${styles.cleanupDescription} ${styles.marginZeroTop}`}
              >
                Il cliente inserisce l&apos;indirizzo per ricevere
                l&apos;ordine a domicilio.
              </p>
            </div>
            <label
              htmlFor={deliveryToggleId}
              className={`${styles.shiftLabel} ${styles.marginZero}`}
            >
              <input
                id={deliveryToggleId}
                type="checkbox"
                className="checkboxInput"
                checked={orderTypes.enableDelivery}
                onChange={(e) =>
                  handleToggleOrderType("enableDelivery", e.target.checked)
                }
              />
              <span className={styles.cleanupLabel}>Abilitato</span>
            </label>
          </div>

          {orderTypes.enableDelivery && (
            <div className={styles.deliverySectionContainer}>
              <div className={styles.flexRowBetween}>
                <label
                  htmlFor={deliveryFeeId}
                  className={`${styles.cleanupDescription} ${styles.marginZero} ${styles.fontWeightMedium}`}
                >
                  Costo del trasporto / consegna (€):
                </label>
                <input
                  id={deliveryFeeId}
                  type="number"
                  step="0.50"
                  min="0"
                  value={orderTypes.deliveryFee ?? 0}
                  onChange={(e) =>
                    onChange(
                      "deliveryFee",
                      parseNonNegativeFloat(e.target.value, 0)
                    )
                  }
                  className="input"
                  style={NUMERIC_INPUT_STYLE}
                />
              </div>

              <div className={styles.flexRowBetween}>
                <label
                  htmlFor={minDeliveryOrderId}
                  className={`${styles.cleanupDescription} ${styles.marginZero} ${styles.fontWeightMedium}`}
                >
                  Spesa minima per la consegna (€):
                </label>
                <input
                  id={minDeliveryOrderId}
                  type="number"
                  step="1.00"
                  min="0"
                  value={orderTypes.minDeliveryOrder ?? 0}
                  onChange={(e) =>
                    onChange(
                      "minDeliveryOrder",
                      parseNonNegativeFloat(e.target.value, 0)
                    )
                  }
                  className="input"
                  style={NUMERIC_INPUT_STYLE}
                />
              </div>

              <div className={styles.flexRowBetween}>
                <label
                  htmlFor={maxDeliveryDistanceId}
                  className={`${styles.cleanupDescription} ${styles.marginZero} ${styles.fontWeightMedium}`}
                >
                  Distanza massima consegna (km):
                </label>
                <input
                  id={maxDeliveryDistanceId}
                  type="number"
                  step="0.5"
                  min="0"
                  value={orderTypes.maxDeliveryDistance ?? 5}
                  onChange={(e) =>
                    onChange(
                      "maxDeliveryDistance",
                      parseNonNegativeFloat(e.target.value, 5)
                    )
                  }
                  className="input"
                  style={NUMERIC_INPUT_STYLE}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}