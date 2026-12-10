 
//tests/context/AuthContext.test.tsx

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { AuthProvider, useAuth } from '../../src/context/AuthContext';

function AuthConsumer() {
  const {
    user,
    loadingAuth,
    login,
    loginWithCredentials,
    verifyPhoneOtp,
    logout,
  } = useAuth();
  const [lastResult, setLastResult] = React.useState('');

  if (loadingAuth) return <div>Caricamento auth...</div>;

  return (
    <div>
      <div data-testid="user-name">{user?.name ?? 'guest'}</div>
      <div data-testid="user-role">{user?.role ?? 'none'}</div>
      <div data-testid="last-result">{lastResult}</div>

      <button type="button" onClick={() => login('admin')}>
        Dev Admin
      </button>

      <button
        type="button"
        onClick={async () => {
          const r = await loginWithCredentials('mario@test.it', 'secret123');
          setLastResult(r.ok ? 'login-ok' : r.error || 'login-err');
        }}
      >
        Login Credenziali
      </button>

      <button
        type="button"
        onClick={async () => {
          const r = await verifyPhoneOtp({
            phone: '+393331234567',
            code: '123456',
            challengeToken: 'tok-1',
          });
          setLastResult(
            r.ok
              ? 'otp-ok'
              : `${r.error ?? 'otp-err'}|needsName=${String(Boolean(r.needsName))}`
          );
        }}
      >
        Verifica OTP
      </button>

      <button type="button" onClick={() => logout()}>
        Logout
      </button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('lancia errore se useAuth è usato fuori da AuthProvider', () => {
    function Outside() {
      useAuth();
      return null;
    }

    expect(() => render(<Outside />)).toThrow(
      "useAuth deve essere usato all'interno di un AuthProvider"
    );
  });

  it('recupera la sessione da /api/auth/me, effettua login e logout', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (method === 'GET' && url.includes('/api/auth/me')) {
        return new Response(JSON.stringify({ user: null }), { status: 200 });
      }
      if (method === 'POST' && url.includes('/api/auth/login')) {
        return new Response(
          JSON.stringify({
            success: true,
            user: {
              id: 'u-1',
              name: 'Mario Rossi',
              role: 'cliente',
            },
          }),
          { status: 200 }
        );
      }
      if (method === 'POST' && url.includes('/api/auth/logout')) {
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }

      return new Response(JSON.stringify({ success: false }), { status: 404 });
    });

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('user-name')).toHaveTextContent('guest');
    });

    fireEvent.click(screen.getByText('Login Credenziali'));
    await waitFor(() => {
      expect(screen.getByTestId('user-name')).toHaveTextContent('Mario Rossi');
      expect(screen.getByTestId('user-role')).toHaveTextContent('cliente');
      expect(screen.getByTestId('last-result')).toHaveTextContent('login-ok');
    });

    fireEvent.click(screen.getByText('Logout'));
    await waitFor(() => {
      expect(screen.getByTestId('user-name')).toHaveTextContent('guest');
    });
  });

  it('restituisce needsName quando verifyPhoneOtp richiede il nome e supporta la Dev Bar in non-prod', async () => {
    vi.stubEnv('NEXT_PUBLIC_DEV_AUTH', 'true');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (method === 'GET' && url.includes('/api/auth/me')) {
        return new Response(JSON.stringify({ user: null }), { status: 200 });
      }
      if (method === 'POST' && url.includes('/api/auth/phone/verify-otp')) {
        return new Response(
          JSON.stringify({
            success: false,
            error: 'Inserisci il tuo nome',
            needsName: true,
          }),
          { status: 400 }
        );
      }
      if (method === 'POST' && url.includes('/api/auth/login')) {
        return new Response(
          JSON.stringify({
            success: true,
            user: {
              id: 'u-dev-admin',
              name: 'Admin Dev',
              role: 'admin',
            },
          }),
          { status: 200 }
        );
      }

      return new Response(JSON.stringify({ success: false }), { status: 404 });
    });

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('user-name')).toHaveTextContent('guest');
    });

    fireEvent.click(screen.getByText('Verifica OTP'));
    await waitFor(() => {
      expect(screen.getByTestId('last-result')).toHaveTextContent(
        'Inserisci il tuo nome|needsName=true'
      );
    });

    fireEvent.click(screen.getByText('Dev Admin'));
    await waitFor(() => {
      expect(screen.getByTestId('user-role')).toHaveTextContent('admin');
    });
  });
});