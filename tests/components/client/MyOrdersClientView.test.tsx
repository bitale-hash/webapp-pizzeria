//tests/components/client/MyOrdersClientView.test.tsx

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import MyOrdersClientView from '../../../src/components/client/my-orders/MyOrdersClientView';
import { LanguageProvider } from '../../../src/context/LanguageContext';
import type { OrderRecord } from '../../../src/components/client/my-orders/OrderCard';

vi.mock('../../../src/components/client/my-orders/OrderCard', () => ({
  default: ({ order }: { order: OrderRecord }) => (
    <div data-testid={`order-card-${order.id}`}>Ordine #{order.id}</div>
  ),
}));

function renderWithLang(ui: React.ReactElement, lang: 'it' | 'en' = 'it') {
  window.localStorage.setItem('pizzeria_client_lang', lang);
  return render(<LanguageProvider>{ui}</LanguageProvider>);
}

const mockOrders: OrderRecord[] = [
  {
    id: 'ORD-101',
    status: 'PENDING',
    totalAmount: 18.5,
    createdAt: '2026-12-15T10:00:00.000Z',
    items: [],
  } as unknown as OrderRecord,
  {
    id: 'ORD-102',
    status: 'COMPLETED',
    totalAmount: 24.0,
    createdAt: '2026-12-14T20:30:00.000Z',
    items: [],
  } as unknown as OrderRecord,
];

describe('Component MyOrdersClientView', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('mostra il messaggio di accesso richiesto se isAuthenticated è false', () => {
    renderWithLang(
      <MyOrdersClientView isAuthenticated={false} orders={mockOrders} />
    );

    expect(
      screen.getByRole('heading', { level: 1, name: '📦 I Miei Ordini' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Devi effettuare l'accesso per visualizzare i tuoi ordini."
      )
    ).toBeInTheDocument();
    expect(screen.queryByTestId('order-card-ORD-101')).not.toBeInTheDocument();
  });

  it('mostra il messaggio lista vuota quando autenticato ma senza ordini', () => {
    renderWithLang(<MyOrdersClientView isAuthenticated={true} orders={[]} />);

    expect(
      screen.getByText('Non hai ancora effettuato ordini.')
    ).toBeInTheDocument();
  });

  it('renderizza tutte le OrderCard quando ci sono ordini', () => {
    renderWithLang(
      <MyOrdersClientView isAuthenticated={true} orders={mockOrders} />
    );

    expect(screen.getByTestId('order-card-ORD-101')).toBeInTheDocument();
    expect(screen.getByTestId('order-card-ORD-102')).toBeInTheDocument();
    expect(
      screen.queryByText('Non hai ancora effettuato ordini.')
    ).not.toBeInTheDocument();
  });

  it('traduce titoli e messaggi in inglese quando la lingua è en', () => {
    renderWithLang(<MyOrdersClientView isAuthenticated={true} orders={[]} />, 'en');

    expect(
      screen.getByRole('heading', { level: 1, name: '📦 My Orders' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('You have not placed any orders yet.')
    ).toBeInTheDocument();
  });
});