//tests/pages/GestioneIngredientiPage.test.tsx

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import PanoramicaPage from '../../src/app/gestore/gestione-ingredienti/page';

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  usePanoramica: vi.fn(),
  handleToggleStock: vi.fn(),
}));

vi.mock('@/src/context/AuthContext', () => ({
  useAuth: () => mocks.useAuth(),
}));

vi.mock('../../src/context/AuthContext', () => ({
  useAuth: () => mocks.useAuth(),
}));

vi.mock('@/src/hooks/usePanoramica', () => ({
  usePanoramica: () => mocks.usePanoramica(),
}));

vi.mock('../../src/hooks/usePanoramica', () => ({
  usePanoramica: () => mocks.usePanoramica(),
}));

vi.mock('../../src/components/gestore/Panoramica/IngredientControlSection', () => ({
  default: ({
    onToggleStock,
  }: {
    onToggleStock: (id: string | number, currentInStock: boolean) => void;
  }) => (
    <button type="button" onClick={() => onToggleStock('12', true)}>
      Toggle Ingrediente 12
    </button>
  ),
}));

vi.mock('../../src/components/gestore/Panoramica/IngredientConsumptionSection', () => ({
  default: () => <div data-testid="consumption-section">Consumi</div>,
}));

describe('PanoramicaPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useAuth.mockReturnValue({ user: { id: 'g1', role: 'gestore' } });
    mocks.usePanoramica.mockReturnValue({
      ingredients: [{ id: 12, name: 'Farina', is_available: true }],
      loading: false,
      updatingId: null,
      handleToggleStock: mocks.handleToggleStock,
    });
  });

  it('nega l’accesso agli utenti non gestore/admin', () => {
    mocks.useAuth.mockReturnValue({ user: { id: 'u1', role: 'cliente' } });

    render(<PanoramicaPage />);
    expect(screen.getByRole('alert')).toHaveTextContent(/Accesso Negato/i);
  });

  it('mostra lo stato di caricamento quando loading è true', () => {
    mocks.usePanoramica.mockReturnValue({
      ingredients: [],
      loading: true,
      updatingId: null,
      handleToggleStock: mocks.handleToggleStock,
    });

    render(<PanoramicaPage />);
    expect(screen.getByRole('status')).toHaveTextContent(
      /Caricamento Panoramica Operativa/i
    );
  });

  it('renderizza controllo e consumi ingredienti e inoltra il toggle stock', () => {
    render(<PanoramicaPage />);

    expect(screen.getByTestId('consumption-section')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Toggle Ingrediente 12' })
    );
    expect(mocks.handleToggleStock).toHaveBeenCalledWith(12, true);
  });
});