//tests/components/client/MenuHeader.test.tsx
// tests/components/client/MenuHeader.test.tsx
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import MenuHeader from '../../../src/components/client/MenuHeader';
import { LanguageProvider } from '../../../src/context/LanguageContext';

function renderMenuHeader(ui: React.ReactElement) {
  return render(<LanguageProvider>{ui}</LanguageProvider>);
}

describe('Component MenuHeader', () => {
  it('renderizza titolo, sottotitolo e nasconde il badge quando il carrello è vuoto', () => {
    const onOpenCart = vi.fn();

    renderMenuHeader(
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

  it('usa il singolare per un solo articolo nel carrello', () => {
    renderMenuHeader(
      <MenuHeader
        totalCartItemsCount={1}
        onOpenCart={vi.fn()}
      />
    );

    const cartBtn = screen.getByRole('button', {
      name: 'Carrello, 1 articolo',
    });
    expect(cartBtn).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('mostra il badge con il conteggio articoli e supporta cartButtonText personalizzato', () => {
    renderMenuHeader(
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