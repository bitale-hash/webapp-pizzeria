//tests/components/ConfirmModal.test.tsx

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ConfirmModal from '../../src/components/ConfirmModal';

describe('Component ConfirmModal', () => {
  it('non renderizza nulla quando isOpen è false', () => {
    render(
      <ConfirmModal
        isOpen={false}
        title="Elimina voce"
        message="Sei sicuro?"
        onConfirm={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('mostra titolo, messaggio, elenco elementi e invoca onConfirm o onClose', () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();

    render(
      <ConfirmModal
        isOpen
        title="Elimina categoria"
        message="Verranno rimosse le seguenti voci:"
        itemsList={['Margherita', 'Diavola']}
        confirmText="Elimina"
        variant="danger"
        onConfirm={onConfirm}
        onClose={onClose}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Elimina categoria')).toBeInTheDocument();
    expect(screen.getByText('Margherita')).toBeInTheDocument();
    expect(screen.getByText('Diavola')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Elimina' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('disabilita i pulsanti e mostra stato di caricamento quando isLoading è true', () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();

    render(
      <ConfirmModal
        isOpen
        title="Salva modifiche"
        message="Attendere..."
        isLoading
        onConfirm={onConfirm}
        onClose={onClose}
      />
    );

    const loadingBtn = screen.getByRole('button', {
      name: 'Operazione in corso...',
    });
    const cancelBtn = screen.getByRole('button', { name: 'Annulla' });

    expect(loadingBtn).toBeDisabled();
    expect(cancelBtn).toBeDisabled();

    fireEvent.click(loadingBtn);
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onConfirm).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});