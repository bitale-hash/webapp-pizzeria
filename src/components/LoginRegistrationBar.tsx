//src/components/LoginRegistrationBar.tsx 
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import styles from './LoginRegistrationBar.module.css';
import { useAuth } from '../context/AuthContext';

export default function LoginRegistrationBar() {
  const router = useRouter();
  const { user, loadingAuth, logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const isRealSession = Boolean(user?.email);
  const canShowPoints =
    user?.role === 'cliente' &&
    typeof user.points === 'number' &&
    Number.isFinite(user.points);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
      router.push('/login');
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div className={styles.bar} role="region" aria-label="Stato account">
      <div className={styles.left}>
        <span>Account:</span>

        {loadingAuth ? (
          <span className={styles.badgeGuest}>Verifica sessione...</span>
        ) : !user ? (
          <span className={styles.badgeGuest}>Non autenticato</span>
        ) : isRealSession ? (
          <>
            <span className={styles.badgeLogged}>
              {user.name} ({user.email})
            </span>
            {canShowPoints && (
              <span>
                Punti: <strong>{Math.max(0, Math.floor(user.points!))}</strong>
              </span>
            )}
          </>
        ) : (
          <span className={styles.badgeMock}>
            Simulazione Dev Bar: {user.name}
          </span>
        )}
      </div>

      <div className={styles.actions}>
        {!user || !isRealSession ? (
          <>
            <Link href="/login?mode=login" className={styles.linkBtn}>
              Accedi
            </Link>
            <Link href="/login?mode=register" className={styles.primaryBtn}>
              Registrati
            </Link>
          </>
        ) : (
          <>
            {user.role === 'cliente' && (
              <Link href="/client/profilo" className={styles.linkBtn}>
                Profilo &amp; Coupon
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className={styles.logoutBtn}
            >
              {isLoggingOut ? 'Uscita...' : 'Esci'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}