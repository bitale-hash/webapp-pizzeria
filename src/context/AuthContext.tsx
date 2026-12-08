//context/AuthContext

'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { UserRole } from '../types';

export interface AuthUser {
  id: string;
  name: string;
  email?: string;
  phone?: string | null;
  points?: number;
  role: UserRole;
}

interface AuthContextType {
  user: AuthUser | null;
  loadingAuth: boolean;
  login: (role: UserRole) => void;
  loginWithCredentials: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; user?: AuthUser }>;
  registerAccount: (data: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => Promise<{ ok: boolean; error?: string; user?: AuthUser }>;
  loginWithGoogle: (
    idToken?: string
  ) => Promise<{ ok: boolean; error?: string; user?: AuthUser }>;
  verifyPhoneOtp: (data: {
    phone: string;
    code: string;
    challengeToken: string;
    name?: string;
  }) => Promise<{
    ok: boolean;
    error?: string;
    needsName?: boolean;
    user?: AuthUser;
  }>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function safeJson(res: Response): Promise<Record<string, unknown>> {
  try {
    const data: unknown = await res.json();
    if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
      return data as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const refreshUser = async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      const json = await safeJson(res);
      if (json.user && typeof json.user === 'object') {
        setUser(json.user as AuthUser);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoadingAuth(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  // [SVILUPPO] Switch rapido di ruolo dalla Dev Bar (disabilitato in produzione)
  const login = (role: UserRole) => {
    if (process.env.NODE_ENV === 'production') {
      return;
    }

    const mockNames: Record<UserRole, string> = {
      cliente: 'Mario Rossi (Cliente)',
      cameriere: 'Marco (Cameriere)',
      corriere: 'Corriere Pizzeria',
      gestore: 'Luigi (Gestore/Cassa)',
      pizzaiolo: 'Giovanni (KDS Cucina)',
      admin: 'Admin Pizzeria',
    };

    setUser({
      id: `dev-${role}`,
      name: mockNames[role],
      role,
    });
  };

  const loginWithCredentials = async (email: string, password: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = await safeJson(res);
      if (!res.ok || json.success === false || !json.user) {
        return {
          ok: false,
          error: typeof json.error === 'string' ? json.error : 'Errore di accesso',
        };
      }
      const nextUser = json.user as AuthUser;
      setUser(nextUser);
      return { ok: true, user: nextUser };
    } catch {
      return { ok: false, error: 'Errore di rete durante l’accesso' };
    }
  };

  const registerAccount = async (data: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const json = await safeJson(res);
      if (!res.ok || json.success === false || !json.user) {
        return {
          ok: false,
          error:
            typeof json.error === 'string'
              ? json.error
              : 'Errore di registrazione',
        };
      }
      const nextUser = json.user as AuthUser;
      setUser(nextUser);
      return { ok: true, user: nextUser };
    } catch {
      return { ok: false, error: 'Errore di rete durante la registrazione' };
    }
  };

  const loginWithGoogle = async (idToken?: string) => {
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(idToken ? { idToken } : { devQuickLogin: true }),
      });
      const json = await safeJson(res);
      if (!res.ok || json.success === false || !json.user) {
        return {
          ok: false,
          error:
            typeof json.error === 'string'
              ? json.error
              : 'Errore accesso Google',
        };
      }
      const nextUser = json.user as AuthUser;
      setUser(nextUser);
      return { ok: true, user: nextUser };
    } catch {
      return { ok: false, error: 'Errore di rete durante l’accesso Google' };
    }
  };

  const verifyPhoneOtp = async (data: {
    phone: string;
    code: string;
    challengeToken: string;
    name?: string;
  }) => {
    try {
      const res = await fetch('/api/auth/phone/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const json = await safeJson(res);
      if (!res.ok || json.success === false || !json.user) {
        return {
          ok: false,
          error:
            typeof json.error === 'string'
              ? json.error
              : 'Verifica non riuscita',
          needsName: Boolean(json.needsName),
        };
      }
      const nextUser = json.user as AuthUser;
      setUser(nextUser);
      return { ok: true, user: nextUser };
    } catch {
      return { ok: false, error: 'Errore di rete durante la verifica OTP' };
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loadingAuth,
        login,
        loginWithCredentials,
        registerAccount,
        loginWithGoogle,
        verifyPhoneOtp,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth deve essere usato all'interno di un AuthProvider");
  }
  return context;
};