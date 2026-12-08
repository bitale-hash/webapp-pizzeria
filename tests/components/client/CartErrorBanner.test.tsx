//tests/components/client/CartErrorBanner.test.tsx

import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import CartErrorBanner from '../../../src/components/client/sub-components/CartErrorBanner';

describe('CartErrorBanner', () => {
  it('non renderizza nulla quando cartError è null o vuoto', () => {
    const { container, rerender } = render(
      <CartErrorBanner cartError={null} onClearError={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();

    rerender(<CartErrorBanner cartError="   " onClearError={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it('mostra il messaggio con role="alert" e invoca onClearError al click su chiudi', () => {
    const onClearError = vi.fn();

    render(
      <CartErrorBanner
        cartError="Coupon non valido"
        onClearError={onClearError}
      />
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Coupon non valido');

    fireEvent.click(screen.getByRole('button', { name: 'Chiudi errore' }));
    expect(onClearError).toHaveBeenCalledTimes(1);
  });
});