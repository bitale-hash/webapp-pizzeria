//tests/components/client/OrderCard.test.tsx

import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import OrderCard, {
  type OrderRecord,
} from '../../../src/components/client/my-orders/OrderCard';

vi.mock('../../../src/components/client/my-orders/ReorderButton', () => ({
  default: ({ items }: { items: unknown[] }) => (
    <button type="button" data-testid="reorder-btn">
      Riordina ({items.length})
    </button>
  ),
}));

describe('OrderCard', () => {
  it('renderizza i dettagli dell’ordine, extra, note, coperto e totale', () => {
    const order: OrderRecord = {
      id: 105,
      createdAt: '2026-12-07T19:30:00.000Z',
      status: 'baking',
      customerName: 'Giulia Verdi',
      pickupTime: '20:15',
      orderType: 'table',
      tableNumber: 6,
      covers: 2,
      totalPrice: 23,
      items: [
        {
          id: 'row-1',
          name: 'Margherita',
          unitPrice: 10,
          quantity: 2,
          extras: ['⚠️ Bufala', { id: 2, name: 'Origano', price: 0 }],
          notes: 'Ben cotta',
        },
      ],
    };

    render(<OrderCard order={order} />);

    expect(screen.getByText('Ordine #105')).toBeInTheDocument();
    expect(screen.getByText('Nel Forno')).toBeInTheDocument();
    expect(screen.getByText('Giulia Verdi')).toBeInTheDocument();
    expect(screen.getByText('20:15')).toBeInTheDocument();
    expect(screen.getByText(/Servizio al Tavolo/i)).toBeInTheDocument();
    expect(screen.getByText(/- 2x Margherita/)).toBeInTheDocument();
    expect(
      screen.getByText(/Ingredienti extra:\s*Bufala, Origano/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Note:\s*Ben cotta/i)).toBeInTheDocument();
    expect(screen.getByText(/Coperto \(2 persone\)/i)).toBeInTheDocument();
    expect(screen.getByText('€3.00')).toBeInTheDocument();
    expect(screen.getByText('€23.00')).toBeInTheDocument();
    expect(screen.getByTestId('reorder-btn')).toHaveTextContent('Riordina (1)');
  });

  it('gestisce consegna a domicilio e date/campi parziali senza mostrare Invalid Date', () => {
    const order: OrderRecord = {
      id: 'ORD-22',
      createdAt: 'not-a-valid-date',
      status: 'delivering',
      orderType: 'delivery',
      deliveryAddress: 'Via Garibaldi 8',
      items: [
        {
          name: 'Diavola',
          price: 9.5,
          quantity: 1,
          selectedExtras: 'Salame piccante, Olive',
        },
      ],
      totalPrice: 12,
    };

    render(<OrderCard order={order} />);

    expect(screen.getByText('Ordine #ORD-22')).toBeInTheDocument();
    expect(screen.getByText('In Consegna')).toBeInTheDocument();
    expect(screen.getByText(/Consegna a Indirizzo:/i)).toBeInTheDocument();
    expect(screen.getByText(/Via Garibaldi 8/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Ingredienti extra:\s*Salame piccante, Olive/i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/Invalid Date/i)).not.toBeInTheDocument();
    expect(screen.getByText('€12.00')).toBeInTheDocument();
  });
});