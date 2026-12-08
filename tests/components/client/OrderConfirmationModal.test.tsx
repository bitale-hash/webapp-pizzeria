//tests/components/client/OrderConfirmationModal.test.tsx

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import OrderConfirmationModal, {
  type OrderConfirmationData,
} from '../../../src/components/client/OrderConfirmationModal';

const mocks = vi.hoisted(() => ({
  getItemDepartment: vi.fn(),
}));

vi.mock('../../../src/context/CartContext', () => ({
  useCart: () => ({
    getItemDepartment: mocks.getItemDepartment,
  }),
}));

const baseOrderData: OrderConfirmationData = {
  id: 'ORD-55',
  customerName: 'Elena Conti',
  pickupTime: '20:00',
  totalPrice: 24,
  grossTotal: 27,
  discountAmount: 3,
  couponCode: 'PIZZA3',
  orderType: 'delivery',
  deliveryFee: 2,
  items: [
    { id: 1, name: 'Margherita', price: 8, quantity: 2 },
    { id: 2, name: 'Birra Artigianale', price: 5, quantity: 2 },
  ],
};

describe('Component OrderConfirmationModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getItemDepartment.mockReturnValue({
      isIgnored: false,
      fixedTimeMinutes: null,
    });
  });

  it('non renderizza nulla se isOpen è false o orderData è null', () => {
    const { rerender } = render(
      <OrderConfirmationModal
        isOpen={false}
        onClose={vi.fn()}
        orderData={baseOrderData}
      />
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <OrderConfirmationModal
        isOpen={true}
        onClose={vi.fn()}
        orderData={null}
      />
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('calcola la fascia oraria standard (+15 min), mostra sconto coupon e spese di consegna, e chiude con Escape o pulsante', () => {
    const onClose = vi.fn();

    render(
      <OrderConfirmationModal
        isOpen={true}
        onClose={onClose}
        orderData={baseOrderData}
      />
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('ID Ordine: #ORD-55')).toBeInTheDocument();
    expect(screen.getByText(/tra le 20:00 e le 20:15/i)).toBeInTheDocument();
    expect(screen.getByText('Riepilogo per Elena Conti')).toBeInTheDocument();
    expect(screen.getByText('Spese di consegna')).toBeInTheDocument();
    expect(screen.getByText('€2.00')).toBeInTheDocument();
    expect(screen.getByText('Sconto coupon (PIZZA3)')).toBeInTheDocument();
    expect(screen.getByText('-€3.00')).toBeInTheDocument();
    expect(screen.getByText('€24.00')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole('button', { name: /Perfetto, ho capito/i })
    );
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('usa i minuti fissi del reparto quando tutti gli articoli appartengono a reparti a tempo fisso', () => {
    mocks.getItemDepartment.mockReturnValue({
      isIgnored: true,
      fixedTimeMinutes: 5,
    });

    render(
      <OrderConfirmationModal
        isOpen={true}
        onClose={vi.fn()}
        orderData={{
          ...baseOrderData,
          id: 'ORD-56',
          pickupTime: '20:10',
          orderType: 'table',
          covers: 3,
          tableServiceFee: 2,
          discountAmount: 0,
          totalPrice: 32,
        }}
      />
    );

    expect(screen.getByText(/tra 5 minuti/i)).toBeInTheDocument();
    expect(screen.getByText('Coperto (3 persone)')).toBeInTheDocument();
    expect(screen.getByText('€6.00')).toBeInTheDocument();
  });
});