//tests/hooks/useCartModalLogic.test.tsx 
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  useCartModalLogic,
  type CartItem,
} from '../../src/hooks/useCartModalLogic';

const mocks = vi.hoisted(() => ({
  getItemDepartment: vi.fn(),
  setCartError: vi.fn(),
  calculateFinalTotal: vi.fn(),
  validateCalendarAndSchedule: vi.fn(),
}));

vi.mock('../../src/context/CartContext', () => ({
  useCart: () => ({
    getItemDepartment: mocks.getItemDepartment,
    cartError: null,
    setCartError: mocks.setCartError,
    calculateFinalTotal: mocks.calculateFinalTotal,
    checkoutMeta: {
      orderType: 'counter',
      tableNumber: '',
      deliveryAddress: '',
      covers: '1',
    },
  }),
}));

vi.mock(
  '../../src/components/client/sub-components/cartScheduleValidation',
  () => ({
    validateCalendarAndSchedule: (...args: unknown[]) =>
      mocks.validateCalendarAndSchedule(...args),
  })
);

const sampleCart: CartItem[] = [
  { id: '1', name: 'Margherita', price: 8, quantity: 2, extras: [] },
];

function HookHarness({
  isOpen = true,
  sendOrder = vi.fn().mockResolvedValue('ORD-101'),
  onClose = vi.fn(),
}: {
  isOpen?: boolean;
  sendOrder?: () => Promise<string | number | null | undefined>;
  onClose?: () => void;
}) {
  const logic = useCartModalLogic({
    isOpen,
    onClose,
    cart: sampleCart,
    totalPrice: 16,
    pickupTime: '20:00',
    availablePickupSlots: ['20:00', '20:30'],
    user: { name: 'Giulia Verdi' },
    sendOrder,
  });

  return (
    <div>
      <span data-testid="gross-total">{logic.grossTotal.toFixed(2)}</span>
      <span data-testid="final-total">{logic.finalPayableTotal.toFixed(2)}</span>
      <span data-testid="order-type">{logic.orderType}</span>
      <span data-testid="confirmed-id">
        {logic.confirmedOrder ? String(logic.confirmedOrder.id) : ''}
      </span>
      <button type="button" onClick={() => logic.setOrderType('table')}>
        Imposta Tavolo
      </button>
      <button
        type="button"
        onClick={() => logic.handleInfoChange('tableNumber', '5')}
      >
        Imposta Tavolo 5
      </button>
      <button
        type="button"
        onClick={() =>
          logic.setAppliedCoupon({
            id: '1',
            code: 'VIP2',
            title: 'Sconto VIP 2€',
            discountAmount: 2,
            minOrderAmount: 0,
          })
        }
      >
        Applica Coupon
      </button>
      <button type="button" onClick={() => void logic.handleOrderSubmit()}>
        Conferma Ordine
      </button>
    </div>
  );
}

describe('Hook useCartModalLogic', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getItemDepartment.mockReturnValue({
      isIgnored: false,
      fixedTimeMinutes: null,
    });
    mocks.calculateFinalTotal.mockResolvedValue(20);
    mocks.validateCalendarAndSchedule.mockReturnValue({ isValid: true });

    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (String(url).includes('/api/settings')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              success: true,
              settings: {
                order_types_config: JSON.stringify({
                  tableServiceFee: 2,
                  deliveryFee: 3,
                }),
              },
            }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ success: true, exceptions: [] }),
      });
    }) as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('calcola totale lordo e netto con coupon e invia l’ordine per un tavolo valido', async () => {
    const sendOrder = vi.fn().mockResolvedValue('ORD-777');

    render(<HookHarness sendOrder={sendOrder} />);

    await waitFor(() => {
      expect(screen.getByTestId('gross-total')).toHaveTextContent('20.00');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Applica Coupon' }));
    expect(screen.getByTestId('final-total')).toHaveTextContent('18.00');

    fireEvent.click(screen.getByRole('button', { name: 'Imposta Tavolo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Imposta Tavolo 5' }));
    expect(screen.getByTestId('order-type')).toHaveTextContent('table');

    fireEvent.click(screen.getByRole('button', { name: 'Conferma Ordine' }));

    await waitFor(() => {
      expect(sendOrder).toHaveBeenCalledWith('Giulia Verdi', '20:00', {
        orderType: 'table',
        tableNumber: '5',
        deliveryAddress: null,
        covers: 1,
        couponCode: 'VIP2',
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('confirmed-id')).toHaveTextContent('ORD-777');
    });
  });

  it('blocca l’invio e imposta cartError quando il numero di tavolo è mancante o non valido', async () => {
    const sendOrder = vi.fn();

    render(<HookHarness sendOrder={sendOrder} />);

    fireEvent.click(screen.getByRole('button', { name: 'Imposta Tavolo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferma Ordine' }));

    await waitFor(() => {
      expect(mocks.setCartError).toHaveBeenCalledWith(
        'Inserisci un numero di tavolo valido.'
      );
    });
    expect(sendOrder).not.toHaveBeenCalled();
  });
});