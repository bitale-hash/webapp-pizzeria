//tests/pages/MyOrdersPage.test.tsx

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import MyOrdersPage from '../../src/app/client/my-orders/page';

const mocks = vi.hoisted(() => ({
  getSessionUserId: vi.fn(),
  findMany: vi.fn(),
  isCoverEntry: vi.fn((item: unknown) => {
    const name = String((item as { name?: string })?.name ?? '').toLowerCase();
    return name.includes('coperto');
  }),
}));

vi.mock('../../src/lib/auth', () => ({
  getSessionUserId: () => mocks.getSessionUserId(),
}));

vi.mock('../../src/lib/prisma', () => ({
  prisma: {
    order: {
      findMany: (...args: unknown[]) => mocks.findMany(...args),
    },
  },
}));

vi.mock('../../src/util/coverUtils', () => ({
  isCoverEntry: (item: unknown) => mocks.isCoverEntry(item),
}));

vi.mock('../../src/components/client/my-orders/OrderCard', () => ({
  default: ({
    order,
  }: {
    order: {
      id: string | number;
      items?: Array<{ name?: string; formatted?: string }>;
      covers?: number | null;
      totalPrice?: number;
    };
  }) => (
    <div data-testid={`order-${order.id}`}>
      <span>Ordine #{order.id}</span>
      <span>Coperti: {order.covers ?? 0}</span>
      <span>Totale: {order.totalPrice}</span>
      <ul>
        {(order.items ?? []).map((it, i) => (
          <li key={i}>{it.formatted ?? it.name}</li>
        ))}
      </ul>
    </div>
  ),
}));

describe('MyOrdersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isCoverEntry.mockImplementation((item: unknown) => {
      const name = String((item as { name?: string })?.name ?? '').toLowerCase();
      return name.includes('coperto');
    });
  });

  it('chiede di effettuare il login se non c’è una sessione attiva', async () => {
    mocks.getSessionUserId.mockResolvedValue(null);

    const ui = await MyOrdersPage();
    render(ui);

    expect(
      screen.getByText(/Devi effettuare l'accesso per visualizzare i tuoi ordini\./i)
    ).toBeInTheDocument();
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it('mostra il messaggio di stato vuoto se l’utente non ha ordini', async () => {
    mocks.getSessionUserId.mockResolvedValue('user-1');
    mocks.findMany.mockResolvedValue([]);

    const ui = await MyOrdersPage();
    render(ui);

    expect(
      screen.getByText(/Non hai ancora effettuato ordini\./i)
    ).toBeInTheDocument();
  });

  it('normalizza gli ordini, estrae i coperti dagli item e formatta extra e note', async () => {
    mocks.getSessionUserId.mockResolvedValue('user-1');
    mocks.findMany.mockResolvedValue([
      {
        id: 77,
        status: 'completed',
        customerName: 'Marco Rossi',
        pickupTime: '21:00',
        orderType: null,
        tableNumber: 3,
        deliveryAddress: null,
        covers: null,
        totalPrice: 25,
        createdAt: new Date('2026-12-07T19:00:00.000Z'),
        items: [
          {
            id: 1,
            productId: 10,
            quantity: 2,
            unitPrice: 10,
            notes: 'Ben cotta',
            selectedExtras: '[{"id":5,"name":"Bufala","price":1.5}]',
            product: { id: 10, name: 'Margherita', price: 10 },
          },
          {
            id: 2,
            name: 'Coperto',
            quantity: 2,
            unitPrice: 1.5,
          },
        ],
      },
    ]);

    const ui = await MyOrdersPage();
    render(ui);

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1' },
        orderBy: { createdAt: 'desc' },
      })
    );

    expect(screen.getByText('Ordine #77')).toBeInTheDocument();
    expect(screen.getByText('Coperti: 2')).toBeInTheDocument();
    expect(screen.getByText('Totale: 25')).toBeInTheDocument();
    expect(
      screen.getByText('2x Margherita (Extra: Bufala) [Note: Ben cotta]')
    ).toBeInTheDocument();
    expect(screen.queryByText(/Coperto/i)).not.toBeInTheDocument();
  });
});