'use client';

import React, { useEffect, useState } from 'react';
import PeriodSelector from './sub-components/PeriodSelector';
import styles from './IngredientConsumptionSection.module.css';

interface IngredientConsumption {
  ingredient_id: number;
  ingredient_name: string;
  totale_grammi_consumati: number;
  price_per_kg: number;
}

export default function IngredientConsumptionSection() {
  const [period, setPeriod] = useState<string>('1month');
  const [data, setData] = useState<IngredientConsumption[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchConsumption() {
      try {
        setLoading(true);
        const res = await fetch(`/api/stats/ingredient-consumption?period=${period}`);
        const json = await res.json();

        if (json.success) {
          setData(json.consumptions);
        } else {
          setError(json.error || 'Errore nel recupero dei dati di consumo');
        }
      } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : 'Errore di rete';
        setError(errorMessage);
      } finally {
        setLoading(false);
      }
    }

    fetchConsumption();
  }, [period]);

  return (
    <section className={styles.consumptionSection}>
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>
          <span>📊</span> Consumo Ingredienti (Base + Extra)
        </h2>
        <span className={styles.badgeCount}>{data.length} Ingredienti</span>
      </div>

      <PeriodSelector selectedPeriod={period} onSelectPeriod={setPeriod} />

      {loading ? (
        <div className={styles.loadingContainer}>
          <div className={styles.spinner}></div>
          <p>Caricamento consumi...</p>
        </div>
      ) : error ? (
        <div className={styles.messageBoxError}>Errore: {error}</div>
      ) : data.length === 0 ? (
        <p className={styles.noDataText}>Nessun consumo registrato per il periodo selezionato.</p>
      ) : (
        <div className={styles.consumptionListContainer}>
          {data.map((row) => {
            const totalGrams = Number(row.totale_grammi_consumati || 0);
            const pricePerKg = Number(row.price_per_kg || 0);
            const estimatedCost = (totalGrams / 1000) * pricePerKg;
            const formattedName = row.ingredient_name
              ? row.ingredient_name.charAt(0).toUpperCase() + row.ingredient_name.slice(1)
              : 'Ingrediente';

            return (
              <div key={row.ingredient_id} className={styles.consumptionRow}>
                <div className={styles.ingredientInfo}>
                  <span className={styles.ingredientMainText}>{formattedName}</span>
                  <span className={styles.ingredientPrice}>
                    Prezzo al Kg: € {pricePerKg.toFixed(2)}
                  </span>
                </div>

                <div className={styles.consumptionDetailsRow}>
                  <div className={styles.textRight}>
                    <div className={styles.ingredientMainText}>{totalGrams.toLocaleString()} g</div>
                    <div className={styles.unitLabel}>Totale Consumato</div>
                  </div>
                  <div className={styles.textRight}>
                    <div className={styles.revenueText}>€ {estimatedCost.toFixed(2)}</div>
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