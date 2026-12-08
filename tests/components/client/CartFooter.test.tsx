//tests/components/client/CartFooter.test.tsx
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import CartFooter, {
  type CartAdditionalInfo,
} from '../../../src/components/client/sub-components/CartFooter';

vi.mock('../../../src/components/client/sub-components/OrderTypeSelector', () => ({
  default: () => <div data-testid="order-type-selector" />,
}));

vi.mock('../../../src/components/client/sub-components/PickupScheduleSection', () => ({
  default: () => <div data-testid="pickup-schedule-section" />,
}));

const defaultInfo: CartAdditionalInfo = {
  tableNumber: '',
  deliveryAddress: '',
  covers: '2',
};

describe('CartFooter', () => {
  it('disabilita l’invio quando l’utente non è loggato e mostra il testo di accesso', () => {
    const onSubmitOrder = vi.fn();

    render(
      <CartFooter
        displayTotal={20}
        orderType="counter"
        setOrderType={vi.fn()}
        additionalInfo={defaultInfo}
        handleInfoChange={vi.fn()}
        hasOnlyFixedTime={false}
        fixedMinutes={0}
        pickupTime="20:00"
        setPickupTime={vi.fn()}
        availablePickupSlots={['20:00', '20:30']}
        user={null}
        isSubmitting={false}
        onClose={vi.fn()}
        onSubmitOrder={onSubmitOrder}
      />
    );

    const submitBtn = screen.getByRole('button', {
      name: /Accedi per Ordinare/i,
    });
    expect(submitBtn).toBeDisabled();
    expect(screen.getByText('€ 20.00')).toBeInTheDocument();

    fireEvent.click(submitBtn);
    expect(onSubmitOrder).not.toHaveBeenCalled();
  });

  it('calcola coperto, parziale, sconto coupon e totale complessivo al tavolo', () => {
    const onSubmitOrder = vi.fn();

    render(
      <CartFooter
        displayTotal={21}
        grossTotal={26}
        discountAmount={5}
        appliedCouponCode="PIZZA5"
        tableServiceFee={1.5}
        deliveryFee={2.5}
        orderType="table"
        setOrderType={vi.fn()}
        additionalInfo={{ tableNumber: '4', deliveryAddress: '', covers: '2' }}
        handleInfoChange={vi.fn()}
        hasOnlyFixedTime={false}
        fixedMinutes={0}
        pickupTime="20:15"
        setPickupTime={vi.fn()}
        availablePickupSlots={['20:15']}
        user={{ id: 'u1', name: 'Mario' }}
        isSubmitting={false}
        onClose={vi.fn()}
        onSubmitOrder={onSubmitOrder}
      />
    );

    expect(
      screen.getByText(/Coperto \(2 persone × €1\.50\):/i)
    ).toBeInTheDocument();
    expect(screen.getByText('€ 3.00')).toBeInTheDocument();
    expect(screen.getByText('€ 26.00')).toBeInTheDocument();
    expect(screen.getByText(/Sconto Coupon \(PIZZA5\):/i)).toBeInTheDocument();
    expect(screen.getByText('-€ 5.00')).toBeInTheDocument();
    expect(screen.getByText('€ 21.00')).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', {
      name: /Invia al Pizzaiolo/i,
    });
    expect(submitBtn).toBeEnabled();

    fireEvent.click(submitBtn);
    expect(onSubmitOrder).toHaveBeenCalledTimes(1);
  });

  it('mostra "Invio in corso..." e disabilita il pulsante durante il submit', () => {
    render(
      <CartFooter
        displayTotal={15}
        deliveryFee={2.5}
        orderType="delivery"
        setOrderType={vi.fn()}
        additionalInfo={{
          tableNumber: '',
          deliveryAddress: 'Via Roma 1',
          covers: '1',
        }}
        handleInfoChange={vi.fn()}
        hasOnlyFixedTime={false}
        fixedMinutes={0}
        pickupTime="21:00"
        setPickupTime={vi.fn()}
        availablePickupSlots={['21:00']}
        user={{ id: 'u1' }}
        isSubmitting={true}
        onClose={vi.fn()}
        onSubmitOrder={vi.fn()}
      />
    );

    const submitBtn = screen.getByRole('button', {
      name: /Invio in corso\.\.\./i,
    });
    expect(submitBtn).toBeDisabled();
    expect(submitBtn).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByText('€ 15.00').length).toBeGreaterThanOrEqual(1);
  });
});