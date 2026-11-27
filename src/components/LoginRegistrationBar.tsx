'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import styles from './LoginRegistrationBar.module.css';
import { useAuth } from '../context/AuthContext';

export default function LoginRegistrationBar() {
  const router = useRouter();
  const { user, loadingAuth, logout } = useAuth();

  const isRealSession = Boolean(user?.email);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <div className={styles.bar}>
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
            {typeof user.points === 'number' && (
              <span>Punti: <strong>{user.points}</strong></span>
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
                Profilo & Coupon
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className={styles.logoutBtn}
            >
              Esci
            </button>
          </>
        )}
      </div>
    </div>
  );
}