// src/components/admin/gestione-avanzata/FinancialSummary.tsx
"use client";

import React from "react";
import PeriodSelector from "../../gestore/Panoramica/sub-components/PeriodSelector";
import SectionLoader from "./sub-components/SectionLoader";
import { useFinancialSummary } from "../../../hooks/useFinancialSummary";
import styles from "./panoramica.module.css";

export default function FinancialSummary() {
  const { period, setPeriod, data, loading } = useFinancialSummary("1month");

  return (
    <section className={styles.compactSection}>
      <div className={styles.categoryManagerHeader}>
        <h2 className={styles.categoryManagerTitle}>
          Riepilogo Finanziario &amp; Margini
        </h2>
        <span className={styles.badgeCount}>
          {data ? `${data.totalOrders} Ordini` : "Bilancio"}
        </span>
      </div>

      <PeriodSelector selectedPeriod={period} onSelectPeriod={setPeriod} />

      {loading ? (
        <SectionLoader message="Calcolo dati finanziari..." />
      ) : !data ? (
        <p className={styles.noDataText}>
          Nessun dato disponibile per il periodo selezionato.
        </p>
      ) : (
        <div className={styles.financialGrid}>
          <div className={styles.metricCard}>
            <span className={styles.metricTitle}>Incasso Totale</span>
            <span
              className={`${styles.metricValue} ${styles.metricValueRevenue}`}
            >
              € {data.totalRevenue.toFixed(2)}
            </span>
          </div>

          <div className={styles.metricCard}>
            <span className={styles.metricTitle}>
              Costi Stimati (Ingredienti)
            </span>
            <span className={`${styles.metricValue} ${styles.metricValueCost}`}>
              € {data.totalEstimatedCost.toFixed(2)}
            </span>
          </div>

          <div className={styles.metricCard}>
            <span className={styles.metricTitle}>Utile Netto Stimato</span>
            <span
              className={`${styles.metricValue} ${styles.metricValueProfit}`}
            >
              € {data.netProfit.toFixed(2)}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}