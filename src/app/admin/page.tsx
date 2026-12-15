// admin/page.tsx
'use client';

import React, { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { usePizzeria } from '../../context/PizzeriaContext';
import CategoryManager from '../../components/admin/CategoryManager';
import ProductManager from '../../components/admin/ProductManager';
import IngredientManager from '../../components/admin/IngredientManager';
import MenuList from '../../components/admin/MenuList';
import ProductionDepartmentCard, {
  type Department,
} from '../../components/admin/ProductionDepartmentCard';
import styles from './page.module.css';

const DEPT_SECTION_STYLE: React.CSSProperties = { marginBottom: '2rem' };

export default function AdminPage() {
  const { user } = useAuth();
  const { menu, departments, fetchDepartments } = usePizzeria();

  useEffect(() => {
    if (user?.role === 'admin') {
      void fetchDepartments();
    }
  }, [user?.role, fetchDepartments]);

  if (user?.role !== 'admin') {
    return (
      <main>
        <div className="container">
          <h1 className="title">Accesso Negato</h1>
          <p>Questa sezione è riservata esclusivamente all'Amministratore.</p>
        </div>
      </main>
    );
  }

  return (
    <main>
      <div className={`container ${styles.pageContainer}`}>
        <h1 className={`title ${styles.pageTitle}`}>
          🛠️ Pannello Amministrazione & Magazzino
        </h1>

        <div style={DEPT_SECTION_STYLE}>
          <ProductionDepartmentCard
            departments={departments as Department[]}
            onRefresh={() => void fetchDepartments()}
          />
        </div>

        {/* Griglia a 3 colonne perfettamente allineate */}
        <div className={styles.adminGrid}>
          <CategoryManager />
          <ProductManager />
          <IngredientManager />
        </div>

        {/* Menù Attuale sotto */}
        <h2 className={`title ${styles.menuTitle}`}>
          Menù Attuale ({menu.length} Prodotti)
        </h2>

        <MenuList />
      </div>
    </main>
  );
}