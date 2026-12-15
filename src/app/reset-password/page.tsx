// src/app/reset-password/page.tsx
'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import styles from '../login/login.module.css';
import { validatePassword } from '../../lib/validation';

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token')?.trim() || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const passwordValidationMsg = newPassword
    ? validatePassword(newPassword).error
    : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError('Token di recupero mancante o non valido.');
      return;
    }

    const passCheck = validatePassword(newPassword);
    if (!passCheck.valid) {
      setError(passCheck.error || 'Password non valida.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('La nuova password e la conferma non coincidono.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          newPassword,
          confirmPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || 'Impossibile reimpostare la password.');
        return;
      }

      setSuccessMsg(
        json.message || 'Password reimpostata con successo. Reindirizzamento...'
      );
      setTimeout(() => {
        router.push('/login');
      }, 1800);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.wrapper}>
      <section className={styles.panel}>
        <Link href="/login" className={styles.backLink}>
          ← Torna al login
        </Link>

        <h1 className={styles.heading} style={{ textAlign: 'left' }}>
          Imposta nuova password
        </h1>
        <p className={styles.description} style={{ textAlign: 'left' }}>
          Scegli una nuova password per il tuo account.
        </p>

        {!token && (
          <div role="alert" className={styles.errorBox}>
            Link non valido: token mancante. Richiedi un nuovo recupero password dal login.
          </div>
        )}

        {error && (
          <div role="alert" className={styles.errorBox}>
            {error}
          </div>
        )}

        {successMsg && (
          <div className={styles.otpBanner} role="status">
            {successMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form" noValidate>
          <div className={styles.fieldGroup}>
            <label htmlFor="new-password" className="label">
              Nuova password *
            </label>
            <input
              id="new-password"
              type="password"
              className="input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min. 8 caratteri, almeno 1 lettera e 1 numero"
              required
              disabled={!token || Boolean(successMsg)}
            />
            {passwordValidationMsg && (
              <span className={styles.fieldError}>{passwordValidationMsg}</span>
            )}
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="confirm-password" className="label">
              Conferma nuova password *
            </label>
            <input
              id="confirm-password"
              type="password"
              className="input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ripeti la nuova password"
              required
              disabled={!token || Boolean(successMsg)}
            />
          </div>

          <button
            type="submit"
            disabled={loading || !token || Boolean(successMsg)}
            className="submitButton"
          >
            {loading ? 'Salvataggio...' : 'Salva nuova password'}
          </button>
        </form>
      </section>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className={styles.wrapper}>Caricamento...</div>}>
      <ResetPasswordForm />
    </Suspense>
  );
}