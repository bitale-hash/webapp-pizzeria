// src/components/admin/CategoryManager.tsx
'use client';

import React, { useState, useEffect, useId, useCallback } from 'react';
import { usePizzeria } from '../../context/PizzeriaContext';
import styles from './CategoryManager.module.css';

interface Department {
  id: number;
  name: string;
}

const HEADING_STYLE: React.CSSProperties = {
  fontSize: '1.25rem',
  marginBottom: '1rem',
};

function parseDepartmentId(rawValue: string): number | null {
  if (!rawValue) return null;
  const parsed = Number.parseInt(rawValue, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export default function CategoryManager() {
  const { categories, addCategory, updateCategory, deleteCategory } =
    usePizzeria();

  const nameId = useId();
  const departmentId = useId();
  const hasIngredientsId = useId();

  const [newCatName, setNewCatName] = useState('');
  const [newCatHasIngredients, setNewCatHasIngredients] = useState(false);
  const [newCatDepartmentId, setNewCatDepartmentId] = useState<number | null>(
    null
  );
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isCreating, setIsCreating] = useState(false);

  const safeCategories = Array.isArray(categories) ? categories : [];

  useEffect(() => {
    let active = true;

    fetch('/api/departments')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.success && Array.isArray(data.data)) {
          setDepartments(data.data);
        }
      })
      .catch((err) => {
        if (active) {
          console.error('Errore caricamento reparti:', err);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleCreateCategory = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const trimmedName = newCatName.trim();
      if (!trimmedName || isCreating) return;

      setIsCreating(true);
      try {
        await Promise.resolve(
          addCategory(trimmedName, newCatHasIngredients, newCatDepartmentId)
        );
        setNewCatName('');
        setNewCatHasIngredients(false);
        setNewCatDepartmentId(null);
      } finally {
        setIsCreating(false);
      }
    },
    [newCatName, isCreating, addCategory, newCatHasIngredients, newCatDepartmentId]
  );

  return (
    <div className="section">
      <h2 className="title" style={HEADING_STYLE}>
        Gestione Categorie
      </h2>

      <form onSubmit={handleCreateCategory} className="form">
        <div>
          <label htmlFor={nameId} className="label">
            Nome Categoria
          </label>
          <input
            id={nameId}
            type="text"
            placeholder="Nome Categoria (es. Pizze)"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            className="input"
            required
          />
        </div>

        <div>
          <label htmlFor={departmentId} className="label">
            Reparto Produzione
          </label>
          <select
            id={departmentId}
            value={newCatDepartmentId ?? ''}
            onChange={(e) =>
              setNewCatDepartmentId(parseDepartmentId(e.target.value))
            }
            className="input"
          >
            <option value="">
              -- Seleziona Reparto Produzione (Opzionale) --
            </option>
            {departments.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name}
              </option>
            ))}
          </select>
        </div>

        <label htmlFor={hasIngredientsId} className={styles.checkboxLabel}>
          <input
            id={hasIngredientsId}
            type="checkbox"
            checked={newCatHasIngredients}
            onChange={(e) => setNewCatHasIngredients(e.target.checked)}
            className="checkboxInput"
          />
          Ha ingredienti interni (es. Pizze/Panini)
        </label>

        <button
          type="submit"
          disabled={isCreating}
          aria-busy={isCreating}
          className="submitButton"
        >
          {isCreating ? 'Creazione in corso...' : 'Crea Categoria 📁'}
        </button>
      </form>

      <div className={styles.categoriesListContainer}>
        {safeCategories.map((cat) => (
          <div
            key={cat.id}
            className={`${styles.categoryItem} ${styles.categoryItemRow}`}
          >
            <span className={styles.categoryText}>
              {cat.name} {cat.hasIngredients ? '🍕' : '🥤'}
            </span>

            <select
              aria-label={`Reparto per ${cat.name}`}
              value={cat.departmentId ?? ''}
              onChange={(e) =>
                updateCategory(
                  cat.id,
                  cat.name,
                  cat.hasIngredients,
                  parseDepartmentId(e.target.value)
                )
              }
              className={`input ${styles.categorySelectInline}`}
            >
              <option value="">-- Nessun Reparto --</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => deleteCategory(cat.id)}
              aria-label={`Elimina categoria ${cat.name}`}
              className={styles.deleteButton}
              title="Elimina categoria"
            >
              🗑️
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}