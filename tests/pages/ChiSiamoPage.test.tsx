//tests/pages/ChiSiamoPage.test.tsx

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ClientChiSiamoPage from '../../src/app/chi-siamo/page';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  useGeneral: vi.fn(),
  useAuth: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mocks.push,
  }),
}));

vi.mock('../../src/context/GeneralContext', () => ({
  useGeneral: () => mocks.useGeneral(),
}));

vi.mock('../../src/context/AuthContext', () => ({
  useAuth: () => mocks.useAuth(),
}));

vi.mock('../../src/components/chi-siamo/PresentationSection', () => ({
  default: ({ generalData }: { generalData?: { title?: string } }) => (
    <div data-testid="presentation-section">{generalData?.title ?? ''}</div>
  ),
}));

vi.mock('../../src/components/chi-siamo/BookingSection', () => ({
  default: ({ onBooking }: { onBooking: () => void }) => (
    <button type="button" onClick={onBooking}>
      Prenota ora
    </button>
  ),
}));

vi.mock('../../src/components/chi-siamo/InfoAndHoursSection', () => ({
  default: () => <div data-testid="info-hours-section">Orari e Info</div>,
}));

describe('ClientChiSiamoPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useGeneral.mockReturnValue({
      generalData: { title: 'Chi Siamo' },
    });
  });

  it('reindirizza a /client se l’utente è autenticato quando si clicca su prenota', () => {
    mocks.useAuth.mockReturnValue({
      user: { id: 'usr-1', name: 'Mario' },
    });

    render(<ClientChiSiamoPage />);

    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByTestId('presentation-section')).toHaveTextContent(
      'Chi Siamo'
    );
    expect(screen.getByTestId('info-hours-section')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Prenota ora' }));
    expect(mocks.push).toHaveBeenCalledWith('/client');
  });

  it('reindirizza a / se l’utente è ospite quando si clicca su prenota', () => {
    mocks.useAuth.mockReturnValue({
      user: null,
    });

    render(<ClientChiSiamoPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Prenota ora' }));
    expect(mocks.push).toHaveBeenCalledWith('/');
  });
});