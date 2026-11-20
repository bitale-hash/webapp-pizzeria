// src/app/admin/gestione-avanzata/page.tsx
'use client';

import React from 'react';
import { useAuth } from '../../../context/AuthContext';

import CategoryIngredientManager from '../../../components/admin/gestione-avanzata/CategoryIngredientManager';
import SalesTopList from '../../../components/admin/gestione-avanzata/SalesTopList';
import FinancialSummary from '../../../components/admin/gestione-avanzata/FinancialSummary';
import CalendarManager from '../../../components/admin/gestione-avanzata/CalendarManager';

export default function AdminGestioneAvanzataPage() {
  const { user } = useAuth();

  if (user?.role !== 'admin') {
    return (
      <main className="flex-center" style={{ minHeight: '100vh' }}>
        <h1 className="title">Accesso Negato</h1>
      </main>
    );
  }

  return (
    <main className="mainContainer">
      <h1 className="title" style={{ marginBottom: '0.5rem' }}>
        📊 Gestione Avanzata, Statistiche & Calendario
      </h1>
      <p className="subtitle" style={{ marginBottom: '2rem' }}>
        Configura le grammature per categoria, consulta la classifica prodotti e il riepilogo finanziario e gestisci le eccezioni del calendario.
      </p>

      <div className="form" style={{ gap: '2rem' }}>  

        <FinancialSummary />
        <SalesTopList />
        
        <CategoryIngredientManager />
        <CalendarManager />

      </div>
    </main>
  );
}