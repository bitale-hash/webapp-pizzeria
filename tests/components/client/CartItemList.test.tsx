//tests/components/client/CartItemList.test.tsx

import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import CartItemList, { type CartItem } from '../../../src/components/client/sub-components/CartItemList';

describe('CartItemList', () => {
  it('mostra il messaggio di carrello vuoto quando non ci sono elementi', () => {
    render(
      <CartItemList
        cart={[]}
        updateQuantity={vi.fn()}
        removeFromCart={vi.fn()}
      />
    );

    expect(screen.getByText('Il carrello è vuoto.')).toBeInTheDocument();
  });

  it('calcola correttamente il totale con extra e quantità, e mostra ingredienti speciali e note', () => {
    const cart: CartItem[] = [
      {
        id: 'row-1',
        name: 'Margherita',
        price: 8,
        quantity: 2,
        notes: 'Ben cotta',
        extras: [
          { id: 1, name: 'Bufala', price: 2 },
          { id: 2, name: 'Basilico fresco', price: 0.5 },
        ],
        ingredients: [
          { id: 10, name: 'Pomodoro', isSpecial: false },
          { id: 11, name: 'Nduja', isSpecial: true },
        ],
      },
    ];

    // (8 + 2 + 0.5) * 2 = 21.00
    render(
      <CartItemList
        cart={cart}
        updateQuantity={vi.fn()}
        removeFromCart={vi.fn()}
      />
    );

    expect(screen.getByText('Margherita')).toBeInTheDocument();
    expect(screen.getByText('Note: Ben cotta')).toBeInTheDocument();
    expect(screen.getByText('Extra: Bufala, Basilico fresco')).toBeInTheDocument();
    expect(screen.getByText(/⚠️\s*Nduja/)).toBeInTheDocument();
    expect(screen.getByText('Pomodoro')).toBeInTheDocument();
    expect(screen.getByText('€ 21.00')).toBeInTheDocument();
  });

  it('invoca updateQuantity e removeFromCart con i parametri corretti', () => {
    const updateQuantity = vi.fn();
    const removeFromCart = vi.fn();

    const cart: CartItem[] = [
      {
        id: 'row-42',
        name: 'Diavola',
        price: 9,
        quantity: 2,
        extras: [],
      },
    ];

    render(
      <CartItemList
        cart={cart}
        updateQuantity={updateQuantity}
        removeFromCart={removeFromCart}
      />
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Aumenta quantità di Diavola' })
    );
    expect(updateQuantity).toHaveBeenCalledWith('row-42', 1);

    fireEvent.click(
      screen.getByRole('button', { name: 'Diminuisci quantità di Diavola' })
    );
    expect(updateQuantity).toHaveBeenCalledWith('row-42', -1);

    fireEvent.click(
      screen.getByRole('button', { name: 'Rimuovi Diavola dal carrello' })
    );
    expect(removeFromCart).toHaveBeenCalledWith('row-42');
  });

  it('gestisce valori numerici negativi o non finiti senza mostrare NaN', () => {
    const cart: CartItem[] = [
      {
        id: 'row-bad',
        name: 'Capricciosa',
        price: Number.NaN,
        quantity: 1,
        extras: [{ id: 1, name: 'Prosciutto', price: -3 }],
      },
    ];

    render(
      <CartItemList
        cart={cart}
        updateQuantity={vi.fn()}
        removeFromCart={vi.fn()}
      />
    );

    expect(screen.getByText('€ 0.00')).toBeInTheDocument();
    expect(screen.queryByText(/NaN/i)).not.toBeInTheDocument();
  });
});