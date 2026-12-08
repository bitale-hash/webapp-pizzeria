//tests/pages/OpenTabPage.test.tsx 
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import OpenTabPage from '../../src/app/gestore/opentab/page';

const mocks = vi.hoisted(() => ({
  useOpenTabs: vi.fn(),
  setSelectedOrder: vi.fn(),
  setPaymentSelection: vi.fn(),
  setIsConfirmOpen: vi.fn(),
  handleQuantityChange: vi.fn(),
  handlePaySelected: vi.fn(),
  getSelectedItemsSummary: vi.fn(() => ['1x Margherita - € 8.00']),
}));

vi.mock('../../src/hooks/useOpenTabs', () => ({
  useOpenTabs: () => mocks.useOpenTabs(),
}));

vi.mock('../../src/components/gestore/opentab/OpenTabSidebar', () => ({
  default: ({
    onSelectOrder,
  }: {
    onSelectOrder: (order: { id: number; tableNumber: string }) => void;
  }) => (
    <button
      type="button"
      onClick={() => onSelectOrder({ id: 101, tableNumber: '5' })}
    >
      Seleziona Tavolo 5
    </button>
  ),
}));

vi.mock('../../src/components/gestore/opentab/OpenTabDetail', () => ({
  default: ({ onOpenConfirm }: { onOpenConfirm: () => void }) => (
    <button type="button" onClick={onOpenConfirm}>
      Apri Conferma Incasso
    </button>
  ),
}));

vi.mock('../../src/components/ConfirmModal', () => ({
  default: ({
    isOpen,
    message,
    onConfirm,
  }: {
    isOpen: boolean;
    message: string;
    onConfirm: () => void;
  }) =>
    isOpen ? (
      <div role="dialog" aria-label="Conferma Incasso">
        <p>{message}</p>
        <button type="button" onClick={onConfirm}>
          Conferma Incasso
        </button>
      </div>
    ) : null,
}));

const baseOpenTabsState = {
  orders: [{ id: 101, tableNumber: '5', totalPrice: 8, items: [] }],
  loading: false,
  selectedOrder: { id: 101, tableNumber: '5', totalPrice: 8, items: [] },
  setSelectedOrder: mocks.setSelectedOrder,
  paymentSelection: {},
  setPaymentSelection: mocks.setPaymentSelection,
  submitting: false,
  isConfirmOpen: false,
  setIsConfirmOpen: mocks.setIsConfirmOpen,
  errorMessage: null,
  setErrorMessage: vi.fn(),
  handleQuantityChange: mocks.handleQuantityChange,
  getSelectedItemsSummary: mocks.getSelectedItemsSummary,
  handlePaySelected: mocks.handlePaySelected,
  fetchOpenTabs: vi.fn(),
};

describe('OpenTabPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useOpenTabs.mockReturnValue({ ...baseOpenTabsState });
  });

  it('mostra lo stato di caricamento accessibile quando loading è true', () => {
    mocks.useOpenTabs.mockReturnValue({
      ...baseOpenTabsState,
      loading: true,
    });

    render(<OpenTabPage />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /Caricamento Open Tab in corso/i
    );
  });

  it('seleziona un ordine azzerando paymentSelection e apre la modale di conferma', () => {
    render(<OpenTabPage />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Seleziona Tavolo 5' })
    );
    expect(mocks.setSelectedOrder).toHaveBeenCalledWith({
      id: 101,
      tableNumber: '5',
    });
    expect(mocks.setPaymentSelection).toHaveBeenCalledWith({});

    fireEvent.click(
      screen.getByRole('button', { name: 'Apri Conferma Incasso' })
    );
    expect(mocks.setIsConfirmOpen).toHaveBeenCalledWith(true);
  });

  it('mostra la modale di conferma con il numero tavolo e invoca handlePaySelected', () => {
    mocks.useOpenTabs.mockReturnValue({
      ...baseOpenTabsState,
      isConfirmOpen: true,
    });

    render(<OpenTabPage />);

    expect(
      screen.getByText('Stai registrando il pagamento per il Tavolo 5:')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Conferma Incasso' }));
    expect(mocks.handlePaySelected).toHaveBeenCalledTimes(1);
  });
});