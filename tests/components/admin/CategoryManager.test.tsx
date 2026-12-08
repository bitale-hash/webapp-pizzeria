//tests/components/admin/CategoryManager.test.tsx

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CategoryManager from '../../../src/components/admin/CategoryManager';

const mocks = vi.hoisted(() => ({
  addCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
  usePizzeria: vi.fn(),
}));

vi.mock('../../../src/context/PizzeriaContext', () => ({
  usePizzeria: () => mocks.usePizzeria(),
}));

describe('CategoryManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.addCategory.mockResolvedValue(undefined);
    mocks.updateCategory.mockResolvedValue(undefined);
    mocks.deleteCategory.mockResolvedValue(undefined);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        json: async () => ({
          success: true,
          data: [
            { id: 10, name: 'Forno Pizze' },
            { id: 20, name: 'Banco Bevande' },
          ],
        }),
      })
    );

    mocks.usePizzeria.mockReturnValue({
      categories: [
        { id: 1, name: 'Pizze', hasIngredients: true, departmentId: 10 },
        { id: 2, name: 'Bevande', hasIngredients: false, departmentId: null },
      ],
      addCategory: mocks.addCategory,
      updateCategory: mocks.updateCategory,
      deleteCategory: mocks.deleteCategory,
    });
  });

  it('carica i reparti, crea una nuova categoria e resetta il form', async () => {
    render(<CategoryManager />);

    await waitFor(() => {
      expect(screen.getAllByRole('option', { name: 'Forno Pizze' }).length).toBeGreaterThan(0);
    });

    fireEvent.change(screen.getByLabelText(/Nome Categoria/i), {
      target: { value: 'Fritti' },
    });
    fireEvent.change(screen.getByLabelText(/Reparto Produzione/i), {
      target: { value: '20' },
    });
    fireEvent.click(screen.getByLabelText(/Ha ingredienti interni/i));

    fireEvent.click(screen.getByRole('button', { name: /Crea Categoria/i }));

    await waitFor(() => {
      expect(mocks.addCategory).toHaveBeenCalledWith('Fritti', true, 20);
    });

    expect(screen.getByLabelText(/Nome Categoria/i)).toHaveValue('');
    expect(screen.getByLabelText(/Ha ingredienti interni/i)).not.toBeChecked();
  });

  it('aggiorna il reparto di una categoria esistente ed elimina una categoria', async () => {
    render(<CategoryManager />);

    await waitFor(() => {
      expect(
        screen.getByRole('combobox', { name: 'Reparto per Bevande' })
      ).toBeInTheDocument();
    });

    fireEvent.change(
      screen.getByRole('combobox', { name: 'Reparto per Bevande' }),
      {
        target: { value: '20' },
      }
    );

    expect(mocks.updateCategory).toHaveBeenCalledWith(2, 'Bevande', false, 20);

    fireEvent.click(
      screen.getByRole('button', { name: 'Elimina categoria Pizze' })
    );
    expect(mocks.deleteCategory).toHaveBeenCalledWith(1);
  });
});