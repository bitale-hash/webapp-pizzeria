'use client';

import React from 'react';
import FinancialSummary from '@/src/components/admin/gestione-avanzata/FinancialSummary';
import SalesTopList from '@/src/components/admin/gestione-avanzata/SalesTopList';
import CategoryIngredientManager from '@/src/components/admin/gestione-avanzata/CategoryIngredientManager';
import CalendarManager from '@/src/components/admin/gestione-avanzata/CalendarManager';
import styles from '../page.module.css';

 

export default function GestioneAvanzataPage() {
  return (
    <main className={styles.pageContainer}>
      <h1 className={styles.pageTitle}>⚙️ Gestione Avanzata</h1>

      <div className={styles.adminGrid}>
        <FinancialSummary />
        <SalesTopList />
        <CategoryIngredientManager />
      </div>

      <h2 className={styles.menuTitle}>Calendario Aperture & Chiusure</h2>
      <CalendarManager />
    </main>
  );
}