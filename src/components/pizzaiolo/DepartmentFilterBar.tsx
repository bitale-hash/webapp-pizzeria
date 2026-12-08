// components/pizzaiolo/DepartmentFilterBar.tsx
import React from 'react';
import styles from './Pizzaiolo.module.css';

export interface Department {
  id: string | number;
  name: string;
  fixedTimeMinutes?: number | null;
}

interface Props {
  departments: Department[];
  selectedDepartmentFilter: string | number;
  onSelectFilter: (id: string | number) => void;
}

export default function DepartmentFilterBar({
  departments,
  selectedDepartmentFilter,
  onSelectFilter,
}: Props) {
  const safeDepartments = Array.isArray(departments) ? departments : [];
  const isAllSelected = String(selectedDepartmentFilter) === 'all';

  return (
    <div
      className={styles.filtersBar}
      role="group"
      aria-label="Filtra ordini per reparto"
    >
      <span className={styles.filterLabel}>Filtra Reparto:</span>
      <button
        type="button"
        onClick={() => onSelectFilter('all')}
        aria-pressed={isAllSelected}
        className={`${styles.filterBtn} ${isAllSelected ? styles.filterBtnActive : ''}`}
      >
        🌐 Tutti i Reparti
      </button>
      {safeDepartments.map((dept) => {
        const isActive = String(selectedDepartmentFilter) === String(dept.id);
        const hasFixedTime =
          typeof dept.fixedTimeMinutes === 'number' && dept.fixedTimeMinutes > 0;

        return (
          <button
            type="button"
            key={dept.id}
            onClick={() => onSelectFilter(dept.id)}
            aria-pressed={isActive}
            className={`${styles.filterBtn} ${isActive ? styles.filterBtnActive : ''}`}
          >
            {hasFixedTime ? '⚡' : '🏭'} {dept.name}
          </button>
        );
      })}
    </div>
  );
}