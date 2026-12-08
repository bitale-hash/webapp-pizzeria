//tests/components/pizzaiolo/OrderStatusModal.test.tsx

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import OrderStatusModal from '../../../src/components/pizzaiolo/OrderStatusModal';

describe('Component OrderStatusModal', () => {
  it('non renderizza nulla quando isOpen è false', () => {
    render(
      <OrderStatusModal
        isOpen={false}
        targetStatus="baking"
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('mostra il testo per infornare l’ordine e conferma o chiude con Escape', () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();

    render(
      <OrderStatusModal
        isOpen
        targetStatus="baking"
        onClose={onClose}
        onConfirm={onConfirm}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('🔥 Infornare Ordine?')).toBeInTheDocument();
    expect(
      screen.getByText('Confermi che le pizze sono nel forno?')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Conferma' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('mostra il testo per ordine pronto quando targetStatus è ready e disabilita i pulsanti se isConfirming', () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();

    render(
      <OrderStatusModal
        isOpen
        targetStatus="ready"
        onClose={onClose}
        onConfirm={onConfirm}
        isConfirming
      />
    );

    expect(screen.getByText('✅ Ordine Pronto?')).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: 'Aggiornamento...' });
    const cancelBtn = screen.getByRole('button', { name: 'Annulla' });

    expect(confirmBtn).toBeDisabled();
    expect(cancelBtn).toBeDisabled();

    fireEvent.click(confirmBtn);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});