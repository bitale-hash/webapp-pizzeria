// components/admin/panoramica/CategoryTabs.tsx
"use client";

import React from "react";
import styles from "../Category.module.css";
import type { Category } from "./CategoryIngredientsList";

interface Props {
  categories: Category[];
  activeTab: number | null;
  onSelectTab: (id: number) => void;
}

export default function CategoryTabs({
  categories,
  activeTab,
  onSelectTab,
}: Props) {
  return (
    <div
      role="tablist"
      aria-label="Categorie disponibili"
      className={styles.categoryTabsContainer}
    >
      {categories.map((category) => {
        const isActive = category.id === activeTab;

        return (
          <button
            key={category.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectTab(category.id)}
            className={`${styles.categoryTabBtn} ${
              isActive ? styles.categoryTabBtnActive : ""
            }`}
          >
            {category.name}
          </button>
        );
      })}
    </div>
  );
}