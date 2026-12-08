//tests/components/client/MenuHeader.test.tsx

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import MenuHeader from '../../../src/components/client/MenuHeader';

describe('Component MenuHeader', () => {
  it('renderizza titolo, sottotitolo e nasconde il badge quando il carrello è vuoto', () => {
    const onOpenCart = vi.fn();

    render(
      <MenuHeader
        title="Il Nostro Menu"
        subtitle="Pizze cotte a legna e birre artigianali"
        totalCartItemsCount={0}
        onOpenCart={onOpenCart}
      />
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Il Nostro Menu' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Pizze cotte a legna e birre artigianali')
    ).toBeInTheDocument();

    const cartBtn = screen.getByRole('button', { name: 'Carrello, vuoto' });
    expect(cartBtn).toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();

    fireEvent.click(cartBtn);
    expect(onOpenCart).toHaveBeenCalledTimes(1);
  });

  it('mostra il badge con il conteggio articoli e supporta cartButtonText personalizzato', () => {
    render(
      <MenuHeader
        title="Menu Tavolo"
        subtitle="Ordina direttamente dal tuo smartphone"
        totalCartItemsCount={4}
        onOpenCart={vi.fn()}
        cartButtonText="Riepilogo"
      />
    );

    const cartBtn = screen.getByRole('button', {
      name: 'Riepilogo, 4 articoli',
    });
    expect(cartBtn).toBeInTheDocument();
    expect(screen.getByText('Riepilogo')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
  });
});