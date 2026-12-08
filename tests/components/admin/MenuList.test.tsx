//tests/components/admin/MenuList.test.tsx

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import MenuList from '../../../src/components/admin/MenuList';

const mocks = vi.hoisted(() => ({
  deleteProduct: vi.fn(),
  reorderCategories: vi.fn(),
  reorderProducts: vi.fn(),
  usePizzeria: vi.fn(),
}));

vi.mock('../../../src/context/PizzeriaContext', () => ({
  usePizzeria: () => mocks.usePizzeria(),
}));

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  motion: {
    div: ({
      children,
      className,
    }: {
      children: React.ReactNode;
      className?: string;
    }) => <div className={className}>{children}</div>,
  },
}));

describe('MenuList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.reorderCategories.mockResolvedValue(undefined);
    mocks.reorderProducts.mockResolvedValue(undefined);
    mocks.usePizzeria.mockReturnValue({
      categories: [
        { id: 1, name: 'Pizze', slug: 'pizze' },
        { id: 2, name: 'Bevande', slug: 'bevande' },
      ],
      menu: [
        {
          id: 101,
          category: 'pizze',
          name: 'Margherita',
          description: 'Classica',
          price: 7.5,
          ingredientIds: [10],
        },
        {
          id: 102,
          category: 'pizze',
          name: 'Diavola',
          description: 'Piccante',
          price: 8.5,
          ingredientIds: [11],
        },
      ],
      ingredients: [
        { id: 10, name: 'Mozzarella', isSpecial: false },
        { id: 11, name: 'Salame piccante', isSpecial: true },
      ],
      deleteProduct: mocks.deleteProduct,
      reorderCategories: mocks.reorderCategories,
      reorderProducts: mocks.reorderProducts,
    });
  });

  it('mostra le categorie, espande una categoria al click ed esegue riordino ed eliminazione', async () => {
    render(<MenuList />);

    expect(screen.getByText('Pizze')).toBeInTheDocument();
    expect(screen.getByText('(2 prodotti)')).toBeInTheDocument();
    expect(screen.queryByText('Margherita')).not.toBeInTheDocument();

    // Riordino categoria senza aprire l'accordion
    fireEvent.click(
      screen.getByRole('button', { name: 'Sposta categoria Pizze giù' })
    );
    await waitFor(() => {
      expect(mocks.reorderCategories).toHaveBeenCalledWith([
        { id: 2, name: 'Bevande', slug: 'bevande' },
        { id: 1, name: 'Pizze', slug: 'pizze' },
      ]);
    });

    // Apertura accordion Pizze
    const pizzasHeader = screen.getByText('Pizze').closest('[role="button"]')!;
    fireEvent.click(pizzasHeader);
    expect(pizzasHeader).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Margherita')).toBeInTheDocument();
    expect(screen.getByText('Mozzarella')).toBeInTheDocument();
    expect(screen.getByText(/Salame piccante/)).toBeInTheDocument();
    expect(screen.getByText('€ 7.50')).toBeInTheDocument();

    // Riordino prodotto
    fireEvent.click(
      screen.getByRole('button', { name: 'Sposta prodotto Margherita giù' })
    );
    await waitFor(() => {
      expect(mocks.reorderProducts).toHaveBeenCalledWith('pizze', 0, 'down');
    });

    // Eliminazione prodotto
    fireEvent.click(
      screen.getByRole('button', { name: 'Elimina prodotto Diavola' })
    );
    expect(mocks.deleteProduct).toHaveBeenCalledWith(102);
  });

  it('mostra il messaggio vuoto quando non ci sono categorie', () => {
    mocks.usePizzeria.mockReturnValue({
      categories: [],
      menu: [],
      ingredients: [],
      deleteProduct: mocks.deleteProduct,
      reorderCategories: mocks.reorderCategories,
      reorderProducts: mocks.reorderProducts,
    });

    render(<MenuList />);
    expect(
      screen.getByText('Nessuna categoria disponibile.')
    ).toBeInTheDocument();
  });
});