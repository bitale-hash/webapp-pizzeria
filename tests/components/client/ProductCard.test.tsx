//tests/components/client/ProductCard.test.tsx

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ProductCard from '../../../src/components/client/ProductCard';
import type { MenuItem, Ingredient } from '../../../src/context/PizzeriaContext';

const sampleProduct = {
  id: 1,
  name: 'Diavola',
  description: 'Pomodoro, fior di latte e salame piccante',
  price: 10,
  image: '/images/diavola.jpg',
} as unknown as MenuItem;

const sampleIngredients = [
  { id: 1, name: 'Pomodoro', isSpecial: false },
  { id: 2, name: 'Salame piccante', isSpecial: true },
] as unknown as Ingredient[];

describe('Component ProductCard', () => {
  it('mostra prezzo scontato, badge sconto, ingredienti speciali e invoca onProductClick', () => {
    const onProductClick = vi.fn();

    render(
      <ProductCard
        product={sampleProduct}
        available={true}
        productIngredients={sampleIngredients}
        onProductClick={onProductClick}
        pricing={{
          originalPrice: 10,
          finalPrice: 8,
          discountPercent: 20,
        }}
      />
    );

    expect(
      screen.getByRole('img', { name: 'Diavola' })
    ).toHaveAttribute('src', '/images/diavola.jpg');
    expect(screen.getByText('€ 10.00')).toBeInTheDocument();
    expect(screen.getByText('-20%')).toBeInTheDocument();
    expect(screen.getByText('€ 8.00')).toBeInTheDocument();
    expect(screen.getByText('⚠️Salame piccante')).toBeInTheDocument();

    const actionBtn = screen.getByRole('button', {
      name: /Aggiungi - Diavola/i,
    });
    expect(actionBtn).toBeEnabled();

    fireEvent.click(actionBtn);
    expect(onProductClick).toHaveBeenCalledWith(sampleProduct);
  });

  it('mostra placeholder senza immagine e disabilita il pulsante quando il prodotto è esaurito', () => {
    const onProductClick = vi.fn();
    const withoutImage = {
      ...sampleProduct,
      image: null,
      price: 9,
    } as unknown as MenuItem;

    render(
      <ProductCard
        product={withoutImage}
        available={false}
        productIngredients={[]}
        onProductClick={onProductClick}
      />
    );

    expect(screen.getByText('🍕 Nessuna foto')).toBeInTheDocument();
    expect(screen.getByText('€ 9.00')).toBeInTheDocument();

    const btn = screen.getByRole('button', { name: 'Diavola - Esaurito' });
    expect(btn).toBeDisabled();
    expect(btn).toHaveTextContent('Esaurito');

    fireEvent.click(btn);
    expect(onProductClick).not.toHaveBeenCalled();
  });
});