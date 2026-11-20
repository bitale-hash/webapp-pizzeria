// src/app/gestore/panoramica/page.tsx
'use client';
 
import { useAuth } from '../../../context/AuthContext';
import { usePanoramica } from '../../../hooks/usePanoramica';

import styles from '../page.module.css';
 
import IngredientControlSection from '../../../components/gestore/Panoramica/IngredientControlSection';  
import IngredientConsumptionSection from '@/src/components/gestore/Panoramica/IngredientConsumptionSection'; 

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
         
        <IngredientControlSection 
          ingredients={ingredients}
          updatingId={updatingId}
          onToggleStock={handleToggleStock}
        />
       <IngredientConsumptionSection />
       
      </div>
    </main>
  );
}