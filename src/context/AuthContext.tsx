//AuthContext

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
  login: (role: UserRole) => void; // [SVILUPPO] Dev Bar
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

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const refreshUser = async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      const json = await res.json();
      if (json?.user) {
        setUser(json.user);
      } else {
        setUser(null);
      }
    } catch {
      // ignora errori di rete temporanei in sviluppo
    } finally {
      setLoadingAuth(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  // [SVILUPPO] Switch rapido di ruolo dalla Dev Bar (solo in memoria)
  const login = (role: UserRole) => {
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
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      return { ok: false, error: json?.error || 'Errore di accesso' };
    }
    setUser(json.user);
    return { ok: true, user: json.user };
  };

  const registerAccount = async (data: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      return { ok: false, error: json?.error || 'Errore di registrazione' };
    }
    setUser(json.user);
    return { ok: true, user: json.user };
  };

  const loginWithGoogle = async (idToken?: string) => {
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(idToken ? { idToken } : { devQuickLogin: true }),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      return { ok: false, error: json?.error || 'Errore accesso Google' };
    }
    setUser(json.user);
    return { ok: true, user: json.user };
  };

  const verifyPhoneOtp = async (data: {
    phone: string;
    code: string;
    challengeToken: string;
    name?: string;
  }) => {
    const res = await fetch('/api/auth/phone/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      return {
        ok: false,
        error: json?.error || 'Verifica non riuscita',
        needsName: Boolean(json?.needsName),
      };
    }
    setUser(json.user);
    return { ok: true, user: json.user };
  };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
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
/*⚠️ Cosa è solo per la fase di sviluppo
login(role) con mockNames e id: 0 resta solo per la Dev Bar in sviluppo; in produzione va rimosso o protetto.

Quando hai salvato AuthContext.tsx, passiamo al prossimo step: src/app/login/login.module.css e src/app/login/page.tsx con i tre pulsanti
 "Continua con Google", "Continua con Email" e "Continua con il telefono". */