//tests/components/gestore/OpenTabDetail.test.tsx
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import OpenTabDetail from '../../../src/components/gestore/opentab/OpenTabDetail';
import type { OpenTabOrder } from '../../../src/hooks/useOpenTabs';

describe('Component OpenTabDetail', () => {
  const sampleOrder = {
    id: 'ord-10',
    tableNumber: '8',
    customerName: 'Luca Verdi',
    items: [
      {
        id: 101,
        name: 'Margherita',
        notes: null,
        quantity: 3,
        quantityPaid: 1,
        unitPrice: 8,
      },
      {
        id: 102,
        name: 'Marinara',
        notes: null,
        quantity: 2,
        quantityPaid: 2,
        unitPrice: 7,
      },
      {
        id: 103,
        name: 'Servizio Tavolo',
        notes: 'Coperto',
        quantity: 2,
        quantityPaid: 0,
        unitPrice: 2.5,
      },
    ],
  } as unknown as OpenTabOrder;

  it('mostra il messaggio di invito quando selectedOrder è null', () => {
    render(
      <OpenTabDetail
        selectedOrder={null}
        paymentSelection={{}}
        onQuantityChange={vi.fn()}
        onOpenConfirm={vi.fn()}
      />
    );

    expect(
      screen.getByText('Seleziona un tavolo a sinistra per gestire il conto.')
    ).toBeInTheDocument();
  });

  it('nasconde le voci già saldate, mostra il Coperto, gestisce + / - e abilita l’incasso quando c’è selezione', () => {
    const onQuantityChange = vi.fn();
    const onOpenConfirm = vi.fn();

    const { rerender } = render(
      <OpenTabDetail
        selectedOrder={sampleOrder}
        paymentSelection={{}}
        onQuantityChange={onQuantityChange}
        onOpenConfirm={onOpenConfirm}
      />
    );

    expect(screen.getByText(/Tavolo 8 - Luca Verdi/i)).toBeInTheDocument();
    expect(screen.queryByText(/Marinara/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Coperto/i)).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', {
      name: /Incassa Selezionati/i,
    });
    expect(submitBtn).toBeDisabled();

    const plusBtn = screen.getByRole('button', {
      name: 'Aumenta quantità da pagare per Margherita',
    });
    fireEvent.click(plusBtn);
    expect(onQuantityChange).toHaveBeenCalledWith(101, 1, 3, 1);

    rerender(
      <OpenTabDetail
        selectedOrder={sampleOrder}
        paymentSelection={{ 101: 1 }}
        onQuantityChange={onQuantityChange}
        onOpenConfirm={onOpenConfirm}
      />
    );

    expect(submitBtn).toBeEnabled();
    expect(screen.getAllByText(/€ 8\.00/)).toHaveLength(2);
    expect(
      screen.getByText((content, element) =>
        element?.tagName.toLowerCase() === 'div' &&
        /Selezionati:/i.test(content) &&
        /€\s*8\.00/.test(content)
      )
    ).toBeInTheDocument();

    fireEvent.click(submitBtn);
    expect(onOpenConfirm).toHaveBeenCalledTimes(1);
  });
});