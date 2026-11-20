// admin/page.tsx
'use client';
 
import { useAuth } from '../../context/AuthContext';
import { usePizzeria } from '../../context/PizzeriaContext';
import CategoryManager from '../../components/admin/CategoryManager';
import ProductManager from '../../components/admin/ProductManager';
import IngredientManager from '../../components/admin/IngredientManager';
import MenuList from '../../components/admin/MenuList';
import styles from './page.module.css';

export default function AdminPage() {
  const { user } = useAuth();
  const pizzeriaData = usePizzeria();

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

        {/* Griglia a 3 colonne perfettamente allineate */}
        <div className={styles.adminGrid}>
          <CategoryManager />
          <ProductManager />
          <IngredientManager />
        </div>

        {/* Menù Attuale sotto */}
        <h2 className={`title ${styles.menuTitle}`}>
          Menù Attuale ({pizzeriaData.menu.length} Prodotti)
        </h2>
        
        <MenuList />
      </div>
    </main>
  );
}