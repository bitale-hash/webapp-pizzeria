//tests/components/pizzaiolo/DepartmentFilterBar.test.tsx

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DepartmentFilterBar from '../../../src/components/pizzaiolo/DepartmentFilterBar';

describe('Component DepartmentFilterBar', () => {
  const mockDepartments = [
    { id: 'dept-forno', name: 'Forno Pizze', fixedTimeMinutes: null },
    { id: 'dept-fritti', name: 'Friggitoria', fixedTimeMinutes: 8 },
  ];

  it('renderizza Tutti i Reparti e i reparti forniti evidenziando il filtro attivo', () => {
    const onSelectFilter = vi.fn();

    render(
      <DepartmentFilterBar
        departments={mockDepartments}
        selectedDepartmentFilter="all"
        onSelectFilter={onSelectFilter}
      />
    );

    const allBtn = screen.getByRole('button', { name: /Tutti i Reparti/i });
    const fornoBtn = screen.getByRole('button', { name: /🏭 Forno Pizze/i });
    const frittiBtn = screen.getByRole('button', { name: /⚡ Friggitoria/i });

    expect(allBtn).toHaveAttribute('aria-pressed', 'true');
    expect(fornoBtn).toHaveAttribute('aria-pressed', 'false');
    expect(frittiBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(frittiBtn);
    expect(onSelectFilter).toHaveBeenCalledWith('dept-fritti');
  });

  it('evidenzia correttamente un reparto attivo anche se id e filtro differiscono tra string e number', () => {
    const onSelectFilter = vi.fn();

    render(
      <DepartmentFilterBar
        departments={[{ id: 2, name: 'Bar & Bevande', fixedTimeMinutes: 3 }]}
        selectedDepartmentFilter="2"
        onSelectFilter={onSelectFilter}
      />
    );

    const barBtn = screen.getByRole('button', { name: /⚡ Bar & Bevande/i });
    expect(barBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Tutti i Reparti/i }));
    expect(onSelectFilter).toHaveBeenCalledWith('all');
  });
});