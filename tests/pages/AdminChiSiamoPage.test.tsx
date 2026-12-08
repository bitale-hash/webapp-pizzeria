//tests/pages/AdminChiSiamoPage.test.tsx

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AdminChiSiamoPage from '../../src/app/admin/chi-siamo/page';

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  useGeneral: vi.fn(),
  updateGeneralData: vi.fn(),
}));

vi.mock('../../src/context/AuthContext', () => ({
  useAuth: () => mocks.useAuth(),
}));

vi.mock('../../src/context/GeneralContext', () => ({
  useGeneral: () => mocks.useGeneral(),
}));

vi.mock('../../src/components/admin/chi-siamo/PresentationCard', () => ({
  default: ({
    title,
    setTitle,
  }: {
    title: string;
    setTitle: (v: string) => void;
  }) => (
    <div>
      <label htmlFor="mock-title">Titolo</label>
      <input
        id="mock-title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
    </div>
  ),
}));

vi.mock('../../src/components/admin/chi-siamo/BookingCard', () => ({
  default: () => <div data-testid="booking-card" />,
}));

vi.mock('../../src/components/admin/chi-siamo/InfoCard', () => ({
  default: () => <div data-testid="info-card" />,
}));

vi.mock('../../src/components/admin/chi-siamo/SocialAndFooterCard', () => ({
  default: () => <div data-testid="social-card" />,
}));

vi.mock('../../src/components/ConfirmModal', () => ({
  default: ({
    isOpen,
    title,
    message,
    onConfirm,
  }: {
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }) =>
    isOpen ? (
      <div role="dialog" aria-label={title}>
        <p>{message}</p>
        <button type="button" onClick={onConfirm}>
          Capito
        </button>
      </div>
    ) : null,
}));

describe('AdminChiSiamoPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateGeneralData.mockResolvedValue(undefined);
    mocks.useGeneral.mockReturnValue({
      generalData: {
        title: 'Benvenuti',
        restaurantName: 'Da Cesare',
      },
      updateGeneralData: mocks.updateGeneralData,
    });
  });

  it('mostra Accesso Negato se l’utente non è admin', () => {
    mocks.useAuth.mockReturnValue({
      user: { id: '1', role: 'client' },
    });

    render(<AdminChiSiamoPage />);
    expect(
      screen.getByRole('heading', { name: 'Accesso Negato' })
    ).toBeInTheDocument();
    expect(mocks.updateGeneralData).not.toHaveBeenCalled();
  });

  it('popola i dati, invia le modifiche e apre il modale di conferma per un admin', async () => {
    mocks.useAuth.mockReturnValue({
      user: { id: 'admin-1', role: 'admin' },
    });

    render(<AdminChiSiamoPage />);

    const titleInput = screen.getByLabelText('Titolo');
    expect(titleInput).toHaveValue('Benvenuti');

    fireEvent.change(titleInput, { target: { value: 'Nuovo Titolo' } });
    fireEvent.click(
      screen.getByRole('button', { name: /Salva Modifiche/i })
    );

    await waitFor(() => {
      expect(mocks.updateGeneralData).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Nuovo Titolo',
          restaurantName: 'Da Cesare',
        })
      );
      expect(screen.getByRole('dialog')).toHaveTextContent(
        'Modifiche e immagini salvate correttamente sul database!'
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Capito' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});