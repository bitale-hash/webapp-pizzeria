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
  login: (role: UserRole) => Promise<boolean>;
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

const DEV_ROLE_ACCOUNTS: Record<
  UserRole,
  | { type: 'google' }
  | { type: 'credentials'; email: string; password: string }
> = {
  cliente: { type: 'google' },
  pizzaiolo: {
    type: 'credentials',
    email: 'mario@test.com',
    password: 'Pizzaiolo1',
  },
  corriere: {
    type: 'credentials',
    email: 'antonio@test.com',
    password: 'Corriere1',
  },
  cameriere: {
    type: 'credentials',
    email: 'giuseppe@test.com',
    password: 'Cameriere1',
  },
  gestore: {
    type: 'credentials',
    email: 'luigi@test.com',
    password: 'Gestore1',
  },
  admin: {
    type: 'credentials',
    email: 'bitontiale@gmail.com',
    password: 'Alessandro1',
  },
};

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

  // [SVILUPPO] Switch rapido di ruolo dalla Dev Bar con sessione reale (disabilitato in produzione)
  const login = async (role: UserRole): Promise<boolean> => {
    if (process.env.NODE_ENV === 'production') {
      return false;
    }

    const account = DEV_ROLE_ACCOUNTS[role];
    if (!account) return false;

    if (account.type === 'google') {
      const res = await loginWithGoogle();
      return res.ok;
    }

    const res = await loginWithCredentials(account.email, account.password);
    return res.ok;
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