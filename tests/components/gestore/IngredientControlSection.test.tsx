//tests/components/gestore/IngredientControlSection.test.tsx

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import IngredientControlSection from '../../../src/components/gestore/Panoramica/IngredientControlSection';

describe('Component IngredientControlSection', () => {
  const sampleIngredients = [
    {
      id: 1,
      name: 'Mozzarella Fior di Latte',
      price: 1.5,
      isSpecial: false,
      inStock: true,
    },
    {
      id: 2,
      name: 'Nduja Piccante',
      price: 2,
      isSpecial: true,
      inStock: false,
    },
  ];

  it('mostra il messaggio vuoto quando non ci sono ingredienti', () => {
    render(
      <IngredientControlSection
        ingredients={[]}
        updatingId={null}
        onToggleStock={vi.fn()}
      />
    );

    expect(screen.getByText('0 totali')).toBeInTheDocument();
    expect(screen.getByText('Nessun ingrediente trovato.')).toBeInTheDocument();
  });

  it('renderizza ingredienti, badge speciale, prezzo formattato e invoca onToggleStock', () => {
    const onToggleStock = vi.fn();

    render(
      <IngredientControlSection
        ingredients={sampleIngredients}
        updatingId={null}
        onToggleStock={onToggleStock}
      />
    );

    expect(screen.getByText('2 totali')).toBeInTheDocument();
    expect(screen.getByText('(€ 1.50)')).toBeInTheDocument();
    expect(screen.getByText('(€ 2.00)')).toBeInTheDocument();
    expect(screen.getByText('⚠️ [Speciale/Allergene]')).toBeInTheDocument();
    expect(screen.getByText('• Disponibile')).toBeInTheDocument();
    expect(screen.getByText('• Finito')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Segna Finito Mozzarella Fior di Latte' })
    );
    expect(onToggleStock).toHaveBeenCalledWith(1, true);

    fireEvent.click(
      screen.getByRole('button', { name: 'Ripristina Nduja Piccante' })
    );
    expect(onToggleStock).toHaveBeenCalledWith(2, false);
  });

  it('mostra "..." e disabilita solo l’ingrediente corrispondente a updatingId', () => {
    const onToggleStock = vi.fn();

    render(
      <IngredientControlSection
        ingredients={sampleIngredients}
        updatingId={1}
        onToggleStock={onToggleStock}
      />
    );

    const updatingBtn = screen.getByRole('button', {
      name: 'Segna Finito Mozzarella Fior di Latte',
    });
    const otherBtn = screen.getByRole('button', {
      name: 'Ripristina Nduja Piccante',
    });

    expect(updatingBtn).toHaveTextContent('...');
    expect(updatingBtn).toBeDisabled();
    expect(otherBtn).toBeEnabled();

    fireEvent.click(updatingBtn);
    expect(onToggleStock).not.toHaveBeenCalled();
  });
});