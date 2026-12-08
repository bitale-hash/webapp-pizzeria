//tests/components/gestore/OpenTabSidebar.test.tsx

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import OpenTabSidebar from '../../../src/components/gestore/opentab/OpenTabSidebar';
import type { OpenTabOrder } from '../../../src/hooks/useOpenTabs';

describe('Component OpenTabSidebar', () => {
  const sampleOrders = [
    {
      id: 'ord-1',
      tableNumber: '5',
      customerName: 'Marco Rossi',
      totalPrice: 42.5,
    },
    {
      id: 'ord-2',
      tableNumber: null,
      customerName: 'Giulia Bianchi',
      totalPrice: 18,
    },
  ] as unknown as OpenTabOrder[];

  it('mostra il messaggio quando non ci sono tavoli aperti', () => {
    render(
      <OpenTabSidebar
        orders={[]}
        selectedOrder={null}
        onSelectOrder={vi.fn()}
      />
    );

    expect(
      screen.getByText('Nessun tavolo aperto al momento.')
    ).toBeInTheDocument();
  });

  it('mostra i tavoli aperti, evidenzia quello selezionato e invoca onSelectOrder al click', () => {
    const onSelectOrder = vi.fn();

    render(
      <OpenTabSidebar
        orders={sampleOrders}
        selectedOrder={sampleOrders[0]}
        onSelectOrder={onSelectOrder}
      />
    );

    const firstBtn = screen.getByRole('button', { name: /Tavolo 5/i });
    const secondBtn = screen.getByRole('button', { name: /Tavolo N\/A/i });

    expect(firstBtn).toHaveAttribute('aria-pressed', 'true');
    expect(secondBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Conto Totale: € 42.50')).toBeInTheDocument();
    expect(screen.getByText('Conto Totale: € 18.00')).toBeInTheDocument();

    fireEvent.click(secondBtn);
    expect(onSelectOrder).toHaveBeenCalledWith(sampleOrders[1]);
  });
});