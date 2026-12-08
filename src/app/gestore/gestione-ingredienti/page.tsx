// src/app/gestore/gestione-ingredienti/page.tsx
'use client';

import React from 'react';
import { useAuth } from '../../../context/AuthContext';
import { usePanoramica } from '../../../hooks/usePanoramica';
import styles from '../page.module.css';
import IngredientControlSection from '../../../../src/components/gestore/Panoramica/IngredientControlSection';
import IngredientConsumptionSection from '../../../../src/components/gestore/Panoramica/IngredientConsumptionSection';

export default function PanoramicaPage() {
  const { user } = useAuth();
  const { ingredients, loading, updatingId, handleToggleStock } =
    usePanoramica();

  if (user?.role !== 'gestore' && user?.role !== 'admin') {
    return (
      <div role="alert" className={styles.div2}>
        <h1>🚫 Accesso Negato</h1>
        <p>Devi essere un gestore per visualizzare questa pagina.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div role="status" aria-live="polite" className={styles.div2}>
        <h2>Caricamento Panoramica Operativa... 🍕</h2>
      </div>
    );
  }

  const onToggleStockSafe = (
    id: string | number,
    currentInStock: boolean
  ): void => {
    const numericId = typeof id === 'number' ? id : Number(id);
    if (!Number.isFinite(numericId)) return;
    void handleToggleStock(numericId, currentInStock);
  };

  return (
    <main className={styles.main}>
      {/* GRIGLIA PRINCIPALE A 2 COLONNE */}
      <div className={styles.div}>
        <IngredientControlSection
          ingredients={ingredients}
          updatingId={updatingId}
          onToggleStock={onToggleStockSafe}
        />
        <IngredientConsumptionSection />
      </div>
    </main>
  );
}