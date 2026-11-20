// components/gestore/Pizzaiolo/DepartmentFilterBar.tsx
import React from 'react';
import styles from './Pizzaiolo.module.css';

interface Department {
  id: string | number;
  name: string;
  fixedTimeMinutes?: number | null;
}

interface Props {
  departments: Department[];
  selectedDepartmentFilter: string | number;
  onSelectFilter: (id: string | number) => void;
}

export default function DepartmentFilterBar({ departments, selectedDepartmentFilter, onSelectFilter }: Props) {
  return (
    <div className={styles.filtersBar}>
      <span className={styles.filterLabel}>Filtra Reparto:</span>
      <button
        type="button"
        onClick={() => onSelectFilter('all')}
        className={`${styles.filterBtn} ${selectedDepartmentFilter === 'all' ? styles.filterBtnActive : ''}`}
      >
        🌐 Tutti i Reparti
      </button>
      {departments.map((dept: Department) => (
        <button
          type="button"
          key={dept.id}
          onClick={() => onSelectFilter(dept.id)}
          className={`${styles.filterBtn} ${selectedDepartmentFilter === dept.id ? styles.filterBtnActive : ''}`}
        >
          {dept.fixedTimeMinutes ? '⚡' : '🏭'} {dept.name}
        </button>
      ))}
    </div>
  );
}