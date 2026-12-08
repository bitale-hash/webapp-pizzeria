//tests/pages/pizzaiolo.page.test.tsx

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PizzaioloPage from '../../src/app/pizzaiolo/page';

const mocks = vi.hoisted(() => ({
  usePizzaioloLogic: vi.fn(),
}));

vi.mock('../../src/hooks/usePizzaioloLogic', () => ({
  usePizzaioloLogic: () => mocks.usePizzaioloLogic(),
}));

vi.mock('../../src/components/OrderCard', () => ({
  default: ({
    order,
    isHistory,
    onAdvanceClick,
    onRevertClick,
  }: {
    order: { id: string; status: string; customerName: string };
    isHistory?: boolean;
    onAdvanceClick?: (id: string, status: string) => void;
    onRevertClick?: (id: string) => void;
  }) => (
    <div data-testid={isHistory ? 'history-order-card' : 'active-order-card'}>
      <span>
        Ordine #{order.id} - {order.customerName}
      </span>
      {!isHistory && onAdvanceClick && (
        <button
          type="button"
          onClick={() => onAdvanceClick(order.id, order.status)}
        >
          Avanza #{order.id}
        </button>
      )}
      {!isHistory && onRevertClick && (
        <button type="button" onClick={() => onRevertClick(order.id)}>
          Ripristina #{order.id}
        </button>
      )}
    </div>
  ),
}));

const baseHookReturn = {
  user: { role: 'pizzaiolo' },
  departments: [
    { id: 1, name: 'Forno', fixedTimeMinutes: null },
    { id: 2, name: 'Fritti', fixedTimeMinutes: 8 },
  ],
  orders: [
    {
      id: '101',
      status: 'pending',
      time: '20:00',
      pickupTime: '20:30',
      customerName: 'Mario Rossi',
      items: [{ id: 1, name: 'Margherita', quantity: 1 }],
    },
    {
      id: '102',
      status: 'completed',
      time: '19:00',
      pickupTime: '19:30',
      customerName: 'Luigi Gialli',
      items: [],
    },
  ],
  completedOrders: [
    {
      id: '99',
      status: 'completed',
      time: '18:30',
      pickupTime: '19:00',
      customerName: 'Anna Verdi',
      items: [{ id: 2, name: 'Diavola', quantity: 1 }],
    },
  ],
  showHistory: false,
  setShowHistory: vi.fn(),
  selectedDepartmentFilter: 'all',
  setSelectedDepartmentFilter: vi.fn(),
  confirmModal: { isOpen: false, orderId: null, targetStatus: null },
  setConfirmModal: vi.fn(),
  delayModal: { isOpen: false, minutes: 15, eligibleCount: 1 },
  closeDelayModal: vi.fn(),
  isDelayingOrders: false,
  delayFeedback: null,
  handleConfirmDelayAllOrders: vi.fn(),
  sortedOrders: [
    {
      id: '101',
      status: 'pending',
      time: '20:00',
      pickupTime: '20:30',
      customerName: 'Mario Rossi',
      items: [{ id: 1, name: 'Margherita', quantity: 1 }],
    },
  ],
  handleDelayAllOrders: vi.fn(),
  handleAdvanceClick: vi.fn(),
  handleConfirmAction: vi.fn(),
  advanceOrderStatus: vi.fn(),
};

describe('Page /pizzaiolo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.usePizzaioloLogic.mockReturnValue({ ...baseHookReturn });
  });

  it('nega l’accesso se l’utente non ha ruolo pizzaiolo o admin', () => {
    mocks.usePizzaioloLogic.mockReturnValue({
      ...baseHookReturn,
      user: { role: 'client' },
    });

    render(<PizzaioloPage />);

    expect(screen.getByText('Accesso Negato')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Questa sezione è riservata esclusivamente ai Pizzaioli.'
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByText('🍕 KDS Cucina - Gestione Ordini')
    ).not.toBeInTheDocument();
  });

  it('permette l’accesso anche all’admin e mostra gli ordini attivi con azioni di avanzamento e ripristino', () => {
    const handleAdvanceClick = vi.fn();
    const advanceOrderStatus = vi.fn();
    const handleDelayAllOrders = vi.fn();

    mocks.usePizzaioloLogic.mockReturnValue({
      ...baseHookReturn,
      user: { role: 'admin' },
      handleAdvanceClick,
      advanceOrderStatus,
      handleDelayAllOrders,
    });

    render(<PizzaioloPage />);

    expect(
      screen.getByText('🍕 KDS Cucina - Gestione Ordini')
    ).toBeInTheDocument();
    expect(screen.getByText('Attivi: 2')).toBeInTheDocument();
    expect(screen.getByText('Completati: 1')).toBeInTheDocument();
    expect(screen.getByText(/Ordine #101 - Mario Rossi/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Avanza #101' }));
    expect(handleAdvanceClick).toHaveBeenCalledWith('101', 'pending');

    fireEvent.click(screen.getByRole('button', { name: 'Ripristina #101' }));
    expect(advanceOrderStatus).toHaveBeenCalledWith('101', 'pending');

    fireEvent.click(screen.getByRole('button', { name: /15 min \(Tutti\)/i }));
    expect(handleDelayAllOrders).toHaveBeenCalledTimes(1);
  });

  it('permette di filtrare per reparto e passare alla vista storico completati', () => {
    const setSelectedDepartmentFilter = vi.fn();
    const setShowHistory = vi.fn();

    mocks.usePizzaioloLogic.mockReturnValue({
      ...baseHookReturn,
      setSelectedDepartmentFilter,
      setShowHistory,
    });

    const { rerender } = render(<PizzaioloPage />);

    fireEvent.click(screen.getByRole('button', { name: /Fritti/i }));
    expect(setSelectedDepartmentFilter).toHaveBeenCalledWith(2);

    fireEvent.click(screen.getByRole('button', { name: /Storico Completati/i }));
    expect(setShowHistory).toHaveBeenCalledWith(true);

    mocks.usePizzaioloLogic.mockReturnValue({
      ...baseHookReturn,
      showHistory: true,
      setSelectedDepartmentFilter,
      setShowHistory,
    });

    rerender(<PizzaioloPage />);

    expect(screen.getByText('Storico Ordini Completati')).toBeInTheDocument();
    expect(screen.getByText('Totale archiviati: 1')).toBeInTheDocument();
    expect(screen.getByText(/Ordine #99 - Anna Verdi/i)).toBeInTheDocument();
  });

  it('mostra la modale di conferma posticipo con solo gli ordini idonei esclusi quelli pronti o completati', () => {
    mocks.usePizzaioloLogic.mockReturnValue({
      ...baseHookReturn,
      delayModal: { isOpen: true, minutes: 15, eligibleCount: 1 },
    });

    render(<PizzaioloPage />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      screen.getByText('Posticipa Ordini di 15 Minuti')
    ).toBeInTheDocument();
    expect(screen.getByText(/#101 - Mario Rossi \(20:30\)/i)).toBeInTheDocument();
    expect(screen.queryByText(/#102 - Luigi Gialli/i)).not.toBeInTheDocument();
  });
});