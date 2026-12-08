//tests/components/admin/ProductManager.test.tsx

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ProductManager from '../../../src/components/admin/ProductManager';

const mocks = vi.hoisted(() => ({
  addProduct: vi.fn(),
  fetchMenu: vi.fn(),
  usePizzeria: vi.fn(),
}));

vi.mock('../../../src/context/PizzeriaContext', () => ({
  usePizzeria: () => mocks.usePizzeria(),
}));

describe('ProductManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.addProduct.mockResolvedValue(undefined);
    mocks.fetchMenu.mockResolvedValue(undefined);
    mocks.usePizzeria.mockReturnValue({
      categories: [
        { id: 1, name: 'Pizze', slug: 'pizze', hasIngredients: true },
        { id: 2, name: 'Bevande', slug: 'bevande', hasIngredients: false },
      ],
      ingredients: [
        {
          id: 10,
          name: 'Mozzarella',
          price: 1.5,
          inStock: true,
          isSpecial: false,
        },
        {
          id: 11,
          name: 'Tartufo',
          price: 3,
          inStock: false,
          isSpecial: true,
        },
      ],
      addProduct: mocks.addProduct,
      fetchMenu: mocks.fetchMenu,
    });
  });

  it('crea un prodotto con categoria, ingredienti selezionati e resetta il form dopo il salvataggio', async () => {
    render(<ProductManager />);

    fireEvent.change(screen.getByLabelText(/Categoria/i), {
      target: { value: 'pizze' },
    });
    fireEvent.change(screen.getByLabelText(/Nome Prodotto/i), {
      target: { value: 'Bufalina' },
    });
    fireEvent.change(screen.getByLabelText(/Descrizione/i), {
      target: { value: 'Pomodoro e bufala DOP' },
    });
    fireEvent.change(screen.getByLabelText(/Prezzo/i), {
      target: { value: '9.5' },
    });

    const ingredientBtn = screen.getByRole('button', {
      name: /Mozzarella/i,
    });
    fireEvent.click(ingredientBtn);
    expect(ingredientBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(
      screen.getByRole('button', { name: /Crea Prodotto/i })
    );

    await waitFor(() => {
      expect(mocks.addProduct).toHaveBeenCalledWith({
        category: 'pizze',
        name: 'Bufalina',
        description: 'Pomodoro e bufala DOP',
        price: 9.5,
        imageFile: null,
        ingredientIds: [10],
      });
      expect(mocks.fetchMenu).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByLabelText(/Nome Prodotto/i)).toHaveValue('');
    expect(screen.getByLabelText(/Prezzo/i)).toHaveValue(null);
  });

  it('mostra un errore se il file immagine supera i 5 MB', () => {
    render(<ProductManager />);

    const fileInput = screen.getByLabelText(/Foto Prodotto/i);
    const largeFile = new File(['x'.repeat(6 * 1024 * 1024)], 'heavy.png', {
      type: 'image/png',
    });

    fireEvent.change(fileInput, {
      target: { files: [largeFile] },
    });

    expect(screen.getByRole('alert')).toHaveTextContent(/supera i 5 MB/i);
    expect(mocks.addProduct).not.toHaveBeenCalled();
  });
});