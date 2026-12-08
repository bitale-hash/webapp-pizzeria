//tests/components/admin/IngredientManager.test.tsx

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import IngredientManager from '../../../src/components/admin/IngredientManager';

const mocks = vi.hoisted(() => ({
  addIngredient: vi.fn(),
  deleteIngredient: vi.fn(),
  fetchMenu: vi.fn(),
  usePizzeria: vi.fn(),
}));

vi.mock('../../../src/context/PizzeriaContext', () => ({
  usePizzeria: () => mocks.usePizzeria(),
}));

vi.mock('../../../src/components/ConfirmModal', () => ({
  default: ({
    isOpen,
    title,
    message,
    itemsList,
    onConfirm,
    onClose,
  }: {
    isOpen: boolean;
    title: string;
    message: string;
    itemsList: string[];
    onConfirm: () => void;
    onClose: () => void;
  }) =>
    isOpen ? (
      <div role="dialog" aria-label={title}>
        <p>{message}</p>
        <ul>
          {itemsList.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <button type="button" onClick={onConfirm}>
          Conferma eliminazione
        </button>
        <button type="button" onClick={onClose}>
          Chiudi modale
        </button>
      </div>
    ) : null,
}));

describe('IngredientManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.addIngredient.mockResolvedValue(undefined);
    mocks.deleteIngredient.mockResolvedValue(undefined);
    mocks.fetchMenu.mockResolvedValue(undefined);
    mocks.usePizzeria.mockReturnValue({
      ingredients: [
        {
          id: 1,
          name: 'Mozzarella di Bufala',
          price: 2.5,
          pricePerKg: 14,
          isSpecial: true,
        },
      ],
      addIngredient: mocks.addIngredient,
      deleteIngredient: mocks.deleteIngredient,
      fetchMenu: mocks.fetchMenu,
    });
  });

  it('aggiunge un nuovo ingrediente speciale e resetta i campi del form', async () => {
    render(<IngredientManager />);

    fireEvent.change(screen.getByLabelText(/Nome Ingrediente/i), {
      target: { value: 'Carciofi' },
    });
    fireEvent.change(screen.getByLabelText(/Prezzo Extra/i), {
      target: { value: '1.5' },
    });
    fireEvent.change(screen.getByLabelText(/Prezzo al Kg/i), {
      target: { value: '8' },
    });
    fireEvent.click(screen.getByLabelText(/Ingrediente Speciale/i));

    fireEvent.click(
      screen.getByRole('button', { name: /Aggiungi Ingrediente/i })
    );

    await waitFor(() => {
      expect(mocks.addIngredient).toHaveBeenCalledWith(
        'Carciofi',
        1.5,
        8,
        true
      );
    });

    expect(screen.getByLabelText(/Nome Ingrediente/i)).toHaveValue('');
    expect(screen.getByLabelText(/Prezzo Extra/i)).toHaveValue(null);
    expect(screen.getByLabelText(/Prezzo al Kg/i)).toHaveValue(null);
  });

  it('apre il modale con i prodotti collegati ed elimina l’ingrediente alla conferma', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: async () => ({ products: ['Pizza Bufalina'] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<IngredientManager />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Elimina ingrediente Mozzarella di Bufala',
      })
    );

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Pizza Bufalina')).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Conferma eliminazione' })
    );

    await waitFor(() => {
      expect(mocks.deleteIngredient).toHaveBeenCalledWith(1);
      expect(mocks.fetchMenu).toHaveBeenCalledTimes(1);
    });

    vi.unstubAllGlobals();
  });
});