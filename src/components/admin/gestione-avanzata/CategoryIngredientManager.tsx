// components/admin/gestione-avanzata/CategoryIngredientManager.tsx
"use client";

import React, { useId } from "react";
import { useCategoryIngredients } from "../../../hooks/useCategoryIngredients";
import CategoryTabs from "./sub-components/CategoryTabs";
import CategoryIngredientsList from "./sub-components/CategoryIngredientsList";
import styles from "./Category.module.css";

export default function CategoryIngredientManager() {
  const feedbackId = useId();
  const {
    categories,
    ingredients,
    quantities,
    activeTab,
    setActiveTab,
    loading,
    saving,
    message,
    handleQuantityChange,
    handleSaveAll,
  } = useCategoryIngredients();

  if (loading) {
    return (
      <div role="status" className={styles.noDataText}>
        Caricamento in corso...
      </div>
    );
  }

  const activeCategory = categories.find((c) => c.id === activeTab);
  const isSuccessMessage = message.includes("successo");

  return (
    <section className={styles.categoryManagerSection}>
      <div className={styles.categoryManagerHeader}>
        <h2 className={styles.categoryManagerTitle}>
          Gestione Grammature Categorie
        </h2>

        <button
          type="button"
          onClick={() => void handleSaveAll()}
          disabled={saving}
          aria-busy={saving}
          className={styles.saveButton}
        >
          {saving ? "Salvataggio..." : "Salva Modifiche"}
        </button>
      </div>

      {message && (
        <div
          id={feedbackId}
          role={isSuccessMessage ? "status" : "alert"}
          className={
            isSuccessMessage
              ? styles.messageBoxSuccess
              : styles.messageBoxError
          }
        >
          {message}
        </div>
      )}

      {categories.length === 0 ? (
        <p className={styles.noDataText}>
          Nessuna categoria trovata con la gestione ingredienti attiva.
        </p>
      ) : (
        <div className={styles.flexColumnGap}>
          <CategoryTabs
            categories={categories}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
          />

          {activeCategory && (
            <CategoryIngredientsList
              activeCategory={activeCategory}
              ingredients={ingredients}
              quantities={quantities}
              onQuantityChange={handleQuantityChange}
            />
          )}
        </div>
      )}
    </section>
  );
}