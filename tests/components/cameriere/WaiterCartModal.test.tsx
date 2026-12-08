//tests/components/cameriere/WaiterCartModal.test.tsx

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CartModalCameriere } from '../../../src/components/cameriere/WaiterCartModal';

const mocks = vi.hoisted(() => ({
  calculateFinalTotal: vi.fn(),
  setTableNumber: vi.fn(),
  setCovers: vi.fn(),
  setLocalError: vi.fn(),
  setCartError: vi.fn(),
  handleWaiterSendOrder: vi.fn(),
  useWaiterCheckout: vi.fn(),
}));

vi.mock('../../../src/context/CartContext', () => ({
  useCart: () => ({
    calculateFinalTotal: mocks.calculateFinalTotal,
  }),
}));

vi.mock('../../../src/hooks/useWaiterCheckout', () => ({
  useWaiterCheckout: (...args: unknown[]) => mocks.useWaiterCheckout(...args),
}));

const sampleCart = [
  {
    id: 'item-1',
    name: 'Margherita',
    price: 8,
    quantity: 2,
    notes: 'Ben cotta',
    extras: [{ name: 'Bufala', price: 2 }],
  },
];

describe('CartModalCameriere (WaiterCartModal)', () => {
  const onClose = vi.fn();
  const updateQuantity = vi.fn();
  const removeFromCart = vi.fn();
  const sendOrder = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.calculateFinalTotal.mockResolvedValue(22);
    mocks.useWaiterCheckout.mockReturnValue({
      tableNumber: '4',
      setTableNumber: mocks.setTableNumber,
      covers: '2',
      setCovers: mocks.setCovers,
      localError: null,
      setLocalError: mocks.setLocalError,
      isSubmitting: false,
      displayTotal: 22,
      cartError: null,
      setCartError: mocks.setCartError,
      handleWaiterSendOrder: mocks.handleWaiterSendOrder,
    });
  });

  it('non renderizza nulla quando isOpen è false', () => {
    render(
      <CartModalCameriere
        isOpen={false}
        onClose={onClose}
        cart={sampleCart}
        updateQuantity={updateQuantity}
        removeFromCart={removeFromCart}
        totalPrice={20}
        availablePickupSlots={['20:00']}
        sendOrder={sendOrder}
      />
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('mostra gli articoli, sincronizza il totale e gestisce quantità, tavolo e invio ordine', async () => {
    render(
      <CartModalCameriere
        isOpen={true}
        onClose={onClose}
        cart={sampleCart}
        updateQuantity={updateQuantity}
        removeFromCart={removeFromCart}
        totalPrice={20}
        availablePickupSlots={['20:00']}
        sendOrder={sendOrder}
        defaultTableNumber="4"
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Margherita')).toBeInTheDocument();
    expect(screen.getByText('Note: Ben cotta')).toBeInTheDocument();
    expect(screen.getByText('Extra: Bufala')).toBeInTheDocument();
    expect(screen.getByText('€ 20.00')).toBeInTheDocument();
    expect(screen.getByText('€ 22.00')).toBeInTheDocument();

    await waitFor(() => {
      expect(mocks.setTableNumber).toHaveBeenCalledWith('4');
      expect(mocks.calculateFinalTotal).toHaveBeenCalledWith('table', 2);
    });

    fireEvent.click(screen.getByRole('button', { name: '+' }));
    expect(updateQuantity).toHaveBeenCalledWith('item-1', 1);

    fireEvent.click(screen.getByRole('button', { name: '-' }));
    expect(updateQuantity).toHaveBeenCalledWith('item-1', -1);

    fireEvent.click(screen.getByRole('button', { name: /Rimuovi/i }));
    expect(removeFromCart).toHaveBeenCalledWith('item-1');

    fireEvent.change(screen.getByLabelText(/Numero Tavolo/i), {
      target: { value: '7' },
    });
    expect(mocks.setTableNumber).toHaveBeenCalledWith('7');

    fireEvent.change(screen.getByLabelText(/Numero Coperti/i), {
      target: { value: '4' },
    });
    expect(mocks.setCovers).toHaveBeenCalledWith('4');

    fireEvent.click(
      screen.getByRole('button', { name: /Invia al Pizzaiolo/i })
    );
    expect(mocks.handleWaiterSendOrder).toHaveBeenCalledTimes(1);
  });

  it('mostra il banner di errore e permette di chiuderlo', () => {
    mocks.useWaiterCheckout.mockReturnValue({
      tableNumber: '',
      setTableNumber: mocks.setTableNumber,
      covers: '1',
      setCovers: mocks.setCovers,
      localError: 'Numero tavolo obbligatorio',
      setLocalError: mocks.setLocalError,
      isSubmitting: false,
      displayTotal: 20,
      cartError: null,
      setCartError: mocks.setCartError,
      handleWaiterSendOrder: mocks.handleWaiterSendOrder,
    });

    render(
      <CartModalCameriere
        isOpen={true}
        onClose={onClose}
        cart={sampleCart}
        updateQuantity={updateQuantity}
        removeFromCart={removeFromCart}
        totalPrice={20}
        availablePickupSlots={['20:00']}
        sendOrder={sendOrder}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Numero tavolo obbligatorio'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Chiudi errore' }));
    expect(mocks.setCartError).toHaveBeenCalledWith(null);
    expect(mocks.setLocalError).toHaveBeenCalledWith(null);
  });
});