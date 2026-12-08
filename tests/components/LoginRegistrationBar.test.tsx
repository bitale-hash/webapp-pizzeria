//tests/components/LoginRegistrationBar.test.tsx

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import LoginRegistrationBar from '../../src/components/LoginRegistrationBar';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  logout: vi.fn(),
  useAuth: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mocks.push,
  }),
}));

vi.mock('../../src/context/AuthContext', () => ({
  useAuth: () => mocks.useAuth(),
}));

describe('Component LoginRegistrationBar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.logout.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mostra Accedi e Registrati quando l’utente non è autenticato', () => {
    mocks.useAuth.mockReturnValue({
      user: null,
      loadingAuth: false,
      logout: mocks.logout,
    });

    render(<LoginRegistrationBar />);

    expect(screen.getByText('Non autenticato')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Accedi' })).toHaveAttribute(
      'href',
      '/login?mode=login'
    );
    expect(screen.getByRole('link', { name: 'Registrati' })).toHaveAttribute(
      'href',
      '/login?mode=register'
    );
  });

  it('mostra nome, email, punti e link Profilo & Coupon per un cliente con sessione reale, e gestisce Esci', async () => {
    mocks.useAuth.mockReturnValue({
      user: {
        id: 'u-10',
        name: 'Giulia Bianchi',
        email: 'giulia@example.com',
        role: 'cliente',
        points: 120,
      },
      loadingAuth: false,
      logout: mocks.logout,
    });

    render(<LoginRegistrationBar />);

    expect(
      screen.getByText('Giulia Bianchi (giulia@example.com)')
    ).toBeInTheDocument();
    expect(screen.getByText('120')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Profilo & Coupon/i })
    ).toHaveAttribute('href', '/client/profilo');

    fireEvent.click(screen.getByRole('button', { name: 'Esci' }));

    await waitFor(() => {
      expect(mocks.logout).toHaveBeenCalledTimes(1);
      expect(mocks.push).toHaveBeenCalledWith('/login');
    });
  });

  it('mostra il badge Simulazione Dev Bar quando l’utente non ha email', () => {
    mocks.useAuth.mockReturnValue({
      user: {
        id: 'dev-gestore',
        name: 'Luigi (Gestore/Cassa)',
        role: 'gestore',
      },
      loadingAuth: false,
      logout: mocks.logout,
    });

    render(<LoginRegistrationBar />);

    expect(
      screen.getByText('Simulazione Dev Bar: Luigi (Gestore/Cassa)')
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Accedi' })).toBeInTheDocument();
  });
});