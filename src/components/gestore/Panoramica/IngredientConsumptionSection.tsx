// components/gestore/Panoramica/IngredientConsumptionSection.tsx
'use client';

import React, { useEffect, useState } from 'react';
import PeriodSelector from './sub-components/PeriodSelector';
import styles from './IngredientConsumptionSection.module.css';

export interface IngredientConsumption {
  ingredient_id: number | string;
  ingredient_name: string;
  totale_grammi_consumati: number;
  price_per_kg: number;
}

function toSafeNumber(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

function formatIngredientName(rawName?: string | null): string {
  if (!rawName) return 'Ingrediente';
  const trimmed = rawName.trim();
  if (!trimmed) return 'Ingrediente';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export default function IngredientConsumptionSection() {
  const [period, setPeriod] = useState<string>('1month');
  const [data, setData] = useState<IngredientConsumption[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function fetchConsumption() {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch(
          `/api/stats/ingredient-consumption?period=${encodeURIComponent(period)}`,
          { cache: 'no-store' }
        );
        const json = await res.json().catch(() => null);

        if (!active) return;

        if (res.ok && json?.success && Array.isArray(json.consumptions)) {
          setData(json.consumptions);
        } else {
          setData([]);
          setError(
            json?.error || 'Errore nel recupero dei dati di consumo'
          );
        }
      } catch (err: unknown) {
        if (!active) return;
        const errorMessage =
          err instanceof Error ? err.message : 'Errore di rete';
        setData([]);
        setError(errorMessage);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchConsumption();
    return () => {
      active = false;
    };
  }, [period]);

  return (
    <section
      className={styles.consumptionSection}
      aria-label="Consumo Ingredienti"
    >
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>
          <span>📊</span> Consumo Ingredienti (Base + Extra)
        </h2>
        <span className={styles.badgeCount}>{data.length} Ingredienti</span>
      </div>

      <PeriodSelector selectedPeriod={period} onSelectPeriod={setPeriod} />

      {loading ? (
        <div className={styles.loadingContainer} role="status" aria-live="polite">
          <div className={styles.spinner} />
          <p>Caricamento consumi...</p>
        </div>
      ) : error ? (
        <div className={styles.messageBoxError} role="alert">
          Errore: {error}
        </div>
      ) : data.length === 0 ? (
        <p className={styles.noDataText}>
          Nessun consumo registrato per il periodo selezionato.
        </p>
      ) : (
        <div className={styles.consumptionListContainer}>
          {data.map((row) => {
            const totalGrams = toSafeNumber(row.totale_grammi_consumati);
            const pricePerKg = toSafeNumber(row.price_per_kg);
            const estimatedCost = (totalGrams / 1000) * pricePerKg;
            const formattedName = formatIngredientName(row.ingredient_name);

            return (
              <div key={row.ingredient_id} className={styles.consumptionRow}>
                <div className={styles.ingredientInfo}>
                  <span className={styles.ingredientMainText}>
                    {formattedName}
                  </span>
                  <span className={styles.ingredientPrice}>
                    Prezzo al Kg: € {pricePerKg.toFixed(2)}
                  </span>
                </div>

                <div className={styles.consumptionDetailsRow}>
                  <div className={styles.textRight}>
                    <div className={styles.ingredientMainText}>
                      {totalGrams.toLocaleString()} g
                    </div>
                    <div className={styles.unitLabel}>Totale Consumato</div>
                  </div>
                  <div className={styles.textRight}>
                    <div className={styles.revenueText}>
                      € {estimatedCost.toFixed(2)}
                    </div>
                    <div className={styles.unitLabel}>Costo Stimato</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}