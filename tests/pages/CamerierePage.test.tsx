//tests/pages/CamerierePage.test.tsx

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CamerierePage from '../../src/app/cameriere/page';

const mocks = vi.hoisted(() => ({
  fetchOrders: vi.fn(),
  advanceOrderStatus: vi.fn(),
  useOrders: vi.fn(),
}));

vi.mock('../../src/context/OrderContext', () => ({
  useOrders: () => mocks.useOrders(),
}));

vi.mock('../../src/components/OrderCard', () => ({
  default: ({
    order,
    isHistory,
    onAdvanceClick,
  }: {
    order: { id: string; tableNumber?: string };
    isHistory?: boolean;
    onAdvanceClick?: (id: string, status: string) => void;
  }) => (
    <div data-testid={isHistory ? 'history-card' : 'active-card'}>
      <span>Ordine #{order.id}</span>
      {!isHistory && onAdvanceClick && (
        <button type="button" onClick={() => onAdvanceClick(order.id, 'ready')}>
          Completa {order.id}
        </button>
      )}
    </div>
  ),
}));

vi.mock('../../src/components/pizzaiolo/OrderStatusModal', () => ({
  default: ({
    isOpen,
    onConfirm,
    onClose,
  }: {
    isOpen: boolean;
    onConfirm: () => void;
    onClose: () => void;
  }) =>
    isOpen ? (
      <div role="dialog">
        <button type="button" onClick={onConfirm}>
          Conferma completamento
        </button>
        <button type="button" onClick={onClose}>
          Annulla
        </button>
      </div>
    ) : null,
}));

describe('CamerierePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchOrders.mockResolvedValue(undefined);
    mocks.advanceOrderStatus.mockResolvedValue(undefined);
    mocks.useOrders.mockReturnValue({
      orders: [
        {
          id: 'ord-1',
          orderType: 'table',
          status: 'ready',
          items: [],
        },
        {
          id: 'ord-2',
          orderType: 'table',
          status: 'preparing',
          items: [],
        },
        {
          id: 'ord-3',
          orderType: 'delivery',
          status: 'ready',
          items: [],
        },
      ],
      completedOrders: [
        {
          id: 'ord-done-1',
          orderType: 'table',
          status: 'completed',
          items: [],
        },
      ],
      advanceOrderStatus: mocks.advanceOrderStatus,
      fetchOrders: mocks.fetchOrders,
    });
  });

  it('filtra solo gli ordini al tavolo pronti/in consegna e apre/conferma la modale di completamento', async () => {
    render(<CamerierePage />);

    await waitFor(() => {
      expect(screen.getByText('Da Servire: 1')).toBeInTheDocument();
    });

    expect(screen.getByText('Ordine #ord-1')).toBeInTheDocument();
    expect(screen.queryByText('Ordine #ord-2')).not.toBeInTheDocument();
    expect(screen.queryByText('Ordine #ord-3')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Completa ord-1' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Conferma completamento' }));

    await waitFor(() => {
      expect(mocks.advanceOrderStatus).toHaveBeenCalledWith('ord-1', 'completed');
    });
  });

  it('permette di passare allo storico dei tavoli serviti', async () => {
    render(<CamerierePage />);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Storico Serviti \(1\)/i })
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Storico Serviti \(1\)/i })
    );

    expect(screen.getByText('Storico Tavoli Serviti')).toBeInTheDocument();
    expect(screen.getByText('Ordine #ord-done-1')).toBeInTheDocument();
  });
});