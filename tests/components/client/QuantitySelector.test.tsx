//tests/components/client/QuantitySelector.test.tsx
import React, { useState } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import QuantitySelector from '../../../src/components/client/QuantitySelector';

function Wrapper({ initialQty = 1, maxQuantity }: { initialQty?: number; maxQuantity?: number }) {
  const [quantity, setQuantity] = useState<number>(initialQty);
  return (
    <QuantitySelector
      quantity={quantity}
      setQuantity={setQuantity}
      maxQuantity={maxQuantity}
    />
  );
}

describe('Component QuantitySelector', () => {
  it('non scende mai sotto 1 e disabilita il pulsante "-" a quantità minima', () => {
    render(<Wrapper initialQty={1} />);

    const minusBtn = screen.getByRole('button', { name: 'Riduci quantità' });
    const plusBtn = screen.getByRole('button', { name: 'Aumenta quantità' });

    expect(screen.getByTestId('quantity-value')).toHaveTextContent('1');
    expect(minusBtn).toBeDisabled();

    fireEvent.click(minusBtn);
    expect(screen.getByTestId('quantity-value')).toHaveTextContent('1');

    fireEvent.click(plusBtn);
    expect(screen.getByTestId('quantity-value')).toHaveTextContent('2');
    expect(minusBtn).toBeEnabled();

    fireEvent.click(minusBtn);
    expect(screen.getByTestId('quantity-value')).toHaveTextContent('1');
    expect(minusBtn).toBeDisabled();
  });

  it('rispetta maxQuantity se impostato', () => {
    render(<Wrapper initialQty={2} maxQuantity={3} />);

    const plusBtn = screen.getByRole('button', { name: 'Aumenta quantità' });

    fireEvent.click(plusBtn);
    expect(screen.getByTestId('quantity-value')).toHaveTextContent('3');
    expect(plusBtn).toBeDisabled();

    fireEvent.click(plusBtn);
    expect(screen.getByTestId('quantity-value')).toHaveTextContent('3');
  });
});