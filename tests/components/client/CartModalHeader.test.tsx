//tests/components/client/CartModalHeader.test.tsx

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CartModalHeader from '../../../src/components/client/sub-components/CartModalHeader';

describe('Component CartModalHeader', () => {
  it('renderizza il titolo con titleId e invoca onClose quando non è in corso un invio', () => {
    const onClose = vi.fn();

    render(
      <CartModalHeader
        titleId="custom-cart-title"
        isSubmitting={false}
        onClose={onClose}
      />
    );

    const heading = screen.getByRole('heading', {
      level: 2,
      name: /Il Tuo Carrello/i,
    });
    expect(heading).toHaveAttribute('id', 'custom-cart-title');

    const closeBtn = screen.getByRole('button', { name: 'Chiudi carrello' });
    expect(closeBtn).toBeEnabled();
    expect(closeBtn).toHaveAttribute('aria-busy', 'false');

    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('disabilita il pulsante di chiusura e imposta aria-busy quando isSubmitting è true', () => {
    const onClose = vi.fn();

    render(
      <CartModalHeader
        titleId="custom-cart-title"
        isSubmitting={true}
        onClose={onClose}
      />
    );

    const closeBtn = screen.getByRole('button', { name: 'Chiudi carrello' });
    expect(closeBtn).toBeDisabled();
    expect(closeBtn).toHaveAttribute('aria-busy', 'true');

    fireEvent.click(closeBtn);
    expect(onClose).not.toHaveBeenCalled();
  });
});