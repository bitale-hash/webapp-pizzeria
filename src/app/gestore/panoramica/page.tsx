// src/app/gestore/panoramica/page.tsx
'use client';

import React from 'react';
import { useAuth } from '../../../context/AuthContext';
import { usePanoramica } from '../../../hooks/usePanoramica';

import styles from '../page.module.css';

import CategoryIngredientManager from '../../../components/gestore/Panoramica/CategoryIngredientManager';
import IngredientControlSection from '../../../components/gestore/Panoramica/IngredientControlSection'; 
import SalesTopList from '@/src/components/gestore/Panoramica/SalesTopList';
import FinancialSummary from '@/src/components/gestore/Panoramica/FinancialSummary';
import IngredientConsumptionSection from '@/src/components/gestore/Panoramica/IngredientConsumptionSection';
import CalendarManager from '@/src/components/gestore/Panoramica/CalendarManager';

export default function PanoramicaPage() {
  const { user } = useAuth();
  const { ingredients, loading, updatingId, handleToggleStock } = usePanoramica();

  if (user?.role !== 'gestore' && user?.role !== 'admin') {
    return (
      <div className={styles.div2}>
        <h1>🚫 Accesso Negato</h1>
        <p>Devi essere un gestore per visualizzare questa pagina.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className={styles.div2}>
        <h2>Caricamento Panoramica Operativa... 🍕</h2>
      </div>
    );
  }

  return (
    <main className={styles.main}>
      {/* GRIGLIA PRINCIPALE A 2 COLONNE */}
      <div className={styles.div}>
        
        {/* COLONNA SU-SINISTRA: Componente Controllo Ingredienti */}
        <IngredientControlSection 
          ingredients={ingredients}
          updatingId={updatingId}
          onToggleStock={handleToggleStock}
        />

        {/* COLONNA SU-DESTRA: Gestione Grammature Categorie */}
        <CategoryIngredientManager />

        {/* COLONNA CENTRALE-SINISTRA: Componente Top Sales */}
        <SalesTopList />

        {/* COLONNA CENTRALE-DESTRA: Riepilogo Finanziario */}
        <FinancialSummary />

        {/* COLONNA GIU: Componente Consumo Ingredienti e Calendario */}
        <IngredientConsumptionSection />
        <CalendarManager />
      </div>
    </main>
  );
}