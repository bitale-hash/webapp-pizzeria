import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  useCartModalLogic: vi.fn(),
  handleOrderSubmit: vi.fn(),
  closeConfirmationAndModal: vi.fn(),
  clearCartError: vi.fn(),
  handleInfoChange: vi.fn(),
  setOrderType: vi.fn(),
  setAppliedCoupon: vi.fn(),
}));

vi.mock('../../../src/hooks/useCartModalLogic', () => ({
  useCartModalLogic: (...args: unknown[]) => mocks.useCartModalLogic(...args),
}));

vi.mock('../../../src/context/CartContext', () => ({
  useCart: vi.fn(() => ({})),
  CartProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('../../../src/components/client/sub-components/CartModalHeader', () => ({
  default: ({
    titleId,
    isSubmitting,
    onClose,
  }: {
    titleId: string;
    isSubmitting: boolean;
    onClose: () => void;
  }) => (
    <div>
      <h2 id={titleId}>🛒 Il Tuo Carrello</h2>
      <button
        type="button"
        disabled={isSubmitting}
        aria-label="Chiudi carrello"
        onClick={onClose}
      >
        ✕
      </button>
    </div>
  ),
}));

vi.mock('../../../src/components/client/sub-components/CartErrorBanner', () => ({
  default: ({
    cartError,
    onClearError,
  }: {
    cartError: string | null;
    onClearError: () => void;
  }) =>
    cartError ? (
      <div role="alert">
        <span>{cartError}</span>
        <button type="button" onClick={onClearError}>
          Chiudi errore
        </button>
      </div>
    ) : null,
}));

vi.mock('../../../src/components/client/sub-components/CartItemList', () => ({
  default: ({ cart }: { cart: { id: string; name: string; quantity: number }[] }) => (
    <div>
      {cart.map((item) => (
        <div key={item.id}>
          {item.quantity}x {item.name}
        </div>
      ))}
    </div>
  ),
}));

vi.mock('../../../src/components/client/sub-components/CartCouponBox', () => ({
  default: ({ disabled }: { disabled?: boolean }) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() =>
        mocks.setAppliedCoupon({ code: 'PIZZA10', discountAmount: 2 })
      }
    >
      Applica Coupon
    </button>
  ),
}));

vi.mock('../../../src/components/client/sub-components/CartFooter', () => ({
  default: ({
    displayTotal,
    isSubmitting,
    onSubmitOrder,
    onClose,
  }: {
    displayTotal: number;
    isSubmitting: boolean;
    onSubmitOrder: () => void;
    onClose: () => void;
  }) => (
    <div>
      <span>Totale: €{displayTotal.toFixed(2)}</span>
      <button type="button" disabled={isSubmitting} onClick={onSubmitOrder}>
        Invia Ordine
      </button>
      <button type="button" onClick={onClose}>
        Annulla Carrello
      </button>
    </div>
  ),
}));

vi.mock('../../../src/components/client/OrderConfirmationModal', () => ({
  default: ({
    isOpen,
    orderData,
    onClose,
  }: {
    isOpen: boolean;
    orderData: { id: string | number; customerName: string } | null;
    onClose: () => void;
  }) =>
    isOpen && orderData ? (
      <div data-testid="order-confirmation">
        <span>
          Confermato #{orderData.id} per {orderData.customerName}
        </span>
        <button type="button" onClick={onClose}>
          Chiudi Conferma
        </button>
      </div>
    ) : null,
}));

import CartModal, { CartModalProps, type CartItem } from '../../../src/components/client/CartModal';

const sampleCart: CartItem[] = [
  {
    id: 'line-1',
    name: 'Margherita',
    price: 8,
    quantity: 2,
    extras: [],
  },
];

const baseLogicReturn = {
  safeCart: sampleCart,
  safeSlots: ['20:00', '20:30'],
  cartError: null,
  clearCartError: mocks.clearCartError,
  confirmedOrder: null,
  isSubmitting: false,
  orderType: 'counter',
  setOrderType: mocks.setOrderType,
  appliedCoupon: null,
  setAppliedCoupon: mocks.setAppliedCoupon,
  orderFees: { tableServiceFee: 1.5, deliveryFee: 2.5 },
  additionalInfo: { tableNumber: '', deliveryAddress: '', covers: '1' },
  handleInfoChange: mocks.handleInfoChange,
  hasOnlyFixedTime: false,
  fixedMinutes: 1,
  grossTotal: 16,
  discountAmount: 0,
  finalPayableTotal: 16,
  handleOrderSubmit: mocks.handleOrderSubmit,
  closeConfirmationAndModal: mocks.closeConfirmationAndModal,
};

describe('Component CartModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useCartModalLogic.mockReturnValue({ ...baseLogicReturn });
  });

  it('non renderizza nulla se isOpen è false', () => {
    render(
      <CartModal
        isOpen={false}
        onClose={vi.fn()}
        cart={sampleCart}
        updateQuantity={vi.fn()}
        removeFromCart={vi.fn()}
        totalPrice={16}
        pickupTime="20:00"
        setPickupTime={vi.fn()}
        availablePickupSlots={['20:00', '20:30']}
        user={{ id: 'u1', name: 'Marco Neri' } as unknown as CartModalProps['user']}
        sendOrder={vi.fn().mockResolvedValue('ord-1')}
      />
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renderizza articoli, totale, coupon e footer, e invoca handleOrderSubmit al click', () => {
    render(
      <CartModal
        isOpen={true}
        onClose={vi.fn()}
        cart={sampleCart}
        updateQuantity={vi.fn()}
        removeFromCart={vi.fn()}
        totalPrice={16}
        pickupTime="20:00"
        setPickupTime={vi.fn()}
        availablePickupSlots={['20:00', '20:30']}
        user={{ id: 'u1', name: 'Marco Neri' } as unknown as CartModalProps['user']}
        sendOrder={vi.fn().mockResolvedValue('ord-1')}
      />
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('🛒 Il Tuo Carrello')).toBeInTheDocument();
    expect(screen.getByText('2x Margherita')).toBeInTheDocument();
    expect(screen.getByText('Totale: €16.00')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Applica Coupon' }));
    expect(mocks.setAppliedCoupon).toHaveBeenCalledWith({
      code: 'PIZZA10',
      discountAmount: 2,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Invia Ordine' }));
    expect(mocks.handleOrderSubmit).toHaveBeenCalledTimes(1);
  });

  it('mostra errore e modale di conferma ordine quando presenti nello stato dell’hook', () => {
    mocks.useCartModalLogic.mockReturnValue({
      ...baseLogicReturn,
      cartError: 'Inserisci un numero di tavolo valido.',
      confirmedOrder: {
        id: 'ORD-900',
        customerName: 'Marco Neri',
        pickupTime: '20:00',
        totalPrice: 16,
        orderType: 'counter',
        tableNumber: null,
        deliveryAddress: null,
        covers: null,
        items: sampleCart,
      },
    });

    render(
      <CartModal
        isOpen={true}
        onClose={vi.fn()}
        cart={sampleCart}
        updateQuantity={vi.fn()}
        removeFromCart={vi.fn()}
        totalPrice={16}
        pickupTime="20:00"
        setPickupTime={vi.fn()}
        availablePickupSlots={['20:00', '20:30']}
        user={{ id: 'u1', name: 'Marco Neri' } as unknown as CartModalProps['user']}
        sendOrder={vi.fn().mockResolvedValue('ord-1')}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Inserisci un numero di tavolo valido.'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi errore' }));
    expect(mocks.clearCartError).toHaveBeenCalledTimes(1);

    expect(screen.getByTestId('order-confirmation')).toHaveTextContent(
      'Confermato #ORD-900 per Marco Neri'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi Conferma' }));
    expect(mocks.closeConfirmationAndModal).toHaveBeenCalledTimes(1);
  });

  it('chiude la modale premendo Escape se non è in corso l’invio', () => {
    const onClose = vi.fn();

    render(
      <CartModal
        isOpen={true}
        onClose={onClose}
        cart={sampleCart}
        updateQuantity={vi.fn()}
        removeFromCart={vi.fn()}
        totalPrice={16}
        pickupTime="20:00"
        setPickupTime={vi.fn()}
        availablePickupSlots={['20:00', '20:30']}
        user={{ id: 'u1', name: 'Marco Neri' } as unknown as CartModalProps['user']}
        sendOrder={vi.fn().mockResolvedValue('ord-1')}
      />
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});