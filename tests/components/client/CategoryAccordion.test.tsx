//tests/components/client/CategoryAccordion.test.tsx

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CategoryAccordion from '../../../src/components/client/CategoryAccordion';
import type { MenuItem, Ingredient } from '../../../src/context/PizzeriaContext';

const sampleCategory = {
  id: 3,
  name: 'Pizze Speciali',
  slug: 'pizze-speciali',
};

const sampleProducts = [
  {
    id: 101,
    name: 'Tartufata',
    description: 'Crema di tartufo, mozzarella e funghi',
    price: 12,
    ingredientIds: [1, 2],
  },
  {
    id: 102,
    name: 'Pistacchiosa',
    description: 'Mortadella e pesto di pistacchio',
    price: 13,
    ingredientIds: [3],
  },
] as unknown as MenuItem[];

const ingredientsMap = new Map<number, Ingredient>([
  [1, { id: 1, name: 'Tartufo', isSpecial: true } as Ingredient],
  [2, { id: 2, name: 'Mozzarella', isSpecial: false } as Ingredient],
  [3, { id: 3, name: 'Pistacchio', isSpecial: true } as Ingredient],
]);

describe('Component CategoryAccordion', () => {
  it('mostra l’intestazione chiusa con conteggio prodotti e invoca onToggleCategory al click', () => {
    const onToggleCategory = vi.fn();

    render(
      <CategoryAccordion
        category={sampleCategory}
        isOpen={false}
        categoryProducts={sampleProducts}
        ingredientsMap={ingredientsMap}
        isProductAvailable={() => true}
        onToggleCategory={onToggleCategory}
        onProductClick={vi.fn()}
      />
    );

    const toggleBtn = screen.getByRole('button', {
      name: /Pizze Speciali \(2\)/i,
    });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Tartufata')).not.toBeInTheDocument();

    fireEvent.click(toggleBtn);
    expect(onToggleCategory).toHaveBeenCalledTimes(1);
    expect(onToggleCategory).toHaveBeenCalledWith(3);
  });

  it('quando aperto mostra i prodotti, gli ingredienti mappati e il messaggio vuoto se non ci sono articoli', () => {
    const onProductClick = vi.fn();

    const { rerender } = render(
      <CategoryAccordion
        category={sampleCategory}
        isOpen={true}
        categoryProducts={sampleProducts}
        ingredientsMap={ingredientsMap}
        isProductAvailable={(prod) => prod.id === 101}
        onToggleCategory={vi.fn()}
        onProductClick={onProductClick}
      />
    );

    const toggleBtn = screen.getByRole('button', {
      name: /Pizze Speciali \(2\)/i,
    });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');

    expect(screen.getByText('Tartufata')).toBeInTheDocument();
    expect(screen.getByText('⚠️Tartufo')).toBeInTheDocument();
    expect(screen.getByText('Mozzarella')).toBeInTheDocument();

    const addTartufata = screen.getByRole('button', {
      name: /Aggiungi - Tartufata/i,
    });
    expect(addTartufata).toBeEnabled();
    fireEvent.click(addTartufata);
    expect(onProductClick).toHaveBeenCalledWith(sampleProducts[0]);

    const soldOutPistacchiosa = screen.getByRole('button', {
      name: 'Pistacchiosa - Esaurito',
    });
    expect(soldOutPistacchiosa).toBeDisabled();

    rerender(
      <CategoryAccordion
        category={sampleCategory}
        isOpen={true}
        categoryProducts={[]}
        ingredientsMap={ingredientsMap}
        isProductAvailable={() => true}
        onToggleCategory={vi.fn()}
        onProductClick={onProductClick}
      />
    );

    expect(
      screen.getByText('Nessun prodotto in questa categoria.')
    ).toBeInTheDocument();
  });
});