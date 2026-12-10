//tests/components/Navbar.test.tsx

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Navbar from '../../src/components/Navbar';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  login: vi.fn(),
  useAuth: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mocks.push,
    refresh: mocks.refresh,
  }),
}));

vi.mock('../../src/context/AuthContext', () => ({
  useAuth: () => mocks.useAuth(),
}));

vi.mock('../../src/components/LoginRegistrationBar', () => ({
  default: () => <div data-testid="login-reg-bar">Login Bar</div>,
}));

describe('Component Navbar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mostra i link ospite e permette il cambio ruolo dalla Dev Bar', async () => {
    mocks.login.mockResolvedValue(true);
    mocks.useAuth.mockReturnValue({
      user: null,
      login: mocks.login,
    });

    render(<Navbar />);

    expect(screen.getByTestId('login-reg-bar')).toBeInTheDocument();
    expect(screen.getByText('🍕 Pizzeria WebApp')).toBeInTheDocument();
    expect(screen.getByText('Menu')).toBeInTheDocument();
    expect(screen.getByText('Chi siamo')).toBeInTheDocument();

    fireEvent.click(screen.getByText('GESTORE'));
    await vi.waitFor(() => {
      expect(mocks.login).toHaveBeenCalledWith('gestore');
      expect(mocks.push).toHaveBeenCalledWith('/gestore');
    });
  });

  it('mostra i link specifici per il ruolo gestore e naviga al click', () => {
    mocks.useAuth.mockReturnValue({
      user: { id: 'u-2', name: 'Luigi', role: 'gestore' },
      login: mocks.login,
    });

    render(<Navbar />);

    expect(screen.getByText('Cassa e Sala')).toBeInTheDocument();
    expect(screen.getByText('Ingredienti & Consumi')).toBeInTheDocument();
    expect(screen.getByText('Open Tab')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Open Tab'));
    expect(mocks.push).toHaveBeenCalledWith('/gestore/opentab');
  });

  it('nasconde il logo principale per i ruoli staff operativi come pizzaiolo', () => {
    mocks.useAuth.mockReturnValue({
      user: { id: 'u-3', name: 'Giovanni', role: 'pizzaiolo' },
      login: mocks.login,
    });

    render(<Navbar />);

    expect(screen.queryByText('🍕 Pizzeria WebApp')).not.toBeInTheDocument();
    expect(screen.getByText('KDS Cucina')).toBeInTheDocument();
  });
});