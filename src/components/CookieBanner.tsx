//src/components/CookieBanner.tsx
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './CookieBanner.module.css';
import {
  readCookieConsent,
  saveCookieConsent,
  acceptAllCookies,
  acceptNecessaryCookiesOnly,
  type CookieConsentState,
} from '../lib/cookieConsent';

export const OPEN_COOKIE_SETTINGS_EVENT = 'pizzeria:open-cookie-settings';

const AUTO_OPEN_PATHS = new Set(['/', '/client']);

export default function CookieBanner() {
  const pathname = usePathname();
  const [isVisible, setIsVisible] = useState(false);
  const [isCustomizing, setIsCustomizing] = useState(false);

  const [preferences, setPreferences] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  const syncFormWithConsent = (consent: CookieConsentState | null) => {
    setPreferences(consent?.preferences ?? false);
    setAnalytics(consent?.analytics ?? false);
    setMarketing(consent?.marketing ?? false);
  };

  useEffect(() => {
    const existing = readCookieConsent();
    syncFormWithConsent(existing);

    if (!existing && pathname && AUTO_OPEN_PATHS.has(pathname)) {
      setIsVisible(true);
    }
  }, [pathname]);

  useEffect(() => {
    const handleOpenSettings = () => {
      const current = readCookieConsent();
      syncFormWithConsent(current);
      setIsCustomizing(true);
      setIsVisible(true);
    };

    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpenSettings);
    return () => {
      window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, handleOpenSettings);
    };
  }, []);

  useEffect(() => {
    if (!isVisible || typeof document === 'undefined') return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isVisible]);

  if (!isVisible) return null;

  const handleAcceptNecessary = () => {
    const saved = acceptNecessaryCookiesOnly();
    syncFormWithConsent(saved);
    setIsCustomizing(false);
    setIsVisible(false);
  };

  const handleAcceptAll = () => {
    const saved = acceptAllCookies();
    syncFormWithConsent(saved);
    setIsCustomizing(false);
    setIsVisible(false);
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = saveCookieConsent({
      preferences,
      analytics,
      marketing,
    });
    syncFormWithConsent(saved);
    setIsCustomizing(false);
    setIsVisible(false);
  };

  return (
    <div className={styles.overlay}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Preferenze cookie e privacy"
        className={styles.modal}
      >
        <div className={styles.header}>
          <h2 className={styles.title}>🍪 Preferenze Cookie e Privacy</h2>
          <p className={styles.description}>
            Utilizziamo cookie tecnici essenziali per far funzionare il sito
            (sessione, sicurezza e carrello) e cookie opzionali per migliorare
            l&apos;esperienza. Scegli come proseguire oppure consulta la{' '}
            <Link href="/privacy" className={styles.policyLink}>
              Privacy Policy
            </Link>{' '}
            e la{' '}
            <Link href="/cookie" className={styles.policyLink}>
              Cookie Policy
            </Link>
            .
          </p>
        </div>

        {isCustomizing && (
          <form onSubmit={handleSaveCustom} className={styles.customForm}>
            <label className={styles.optionRowDisabled}>
              <span>
                <strong>Essenziali</strong> — Sessione, sicurezza e carrello
                (sempre attivi)
              </span>
              <input type="checkbox" checked disabled />
            </label>

            <label className={styles.optionRow}>
              <span>
                <strong>Preferenze</strong> — Opzioni facoltative
                dell&apos;interfaccia
              </span>
              <input
                type="checkbox"
                checked={preferences}
                onChange={(e) => setPreferences(e.target.checked)}
              />
            </label>

            <label className={styles.optionRow}>
              <span>
                <strong>Statistiche (Analytics)</strong> — Misurazione anonima o
                aggregata
              </span>
              <input
                type="checkbox"
                checked={analytics}
                onChange={(e) => setAnalytics(e.target.checked)}
              />
            </label>

            <label className={styles.optionRow}>
              <span>
                <strong>Marketing</strong> — Promozioni e contenuti
                personalizzati
              </span>
              <input
                type="checkbox"
                checked={marketing}
                onChange={(e) => setMarketing(e.target.checked)}
              />
            </label>

            <div className={styles.formActions}>
              <button type="submit" className={styles.btnSaveCustom}>
                Salva preferenze
              </button>
            </div>
          </form>
        )}

        <div className={styles.actions}>
          <button
            type="button"
            onClick={handleAcceptAll}
            className={styles.btnAcceptAll}
          >
            Accetta tutti i cookies
          </button>

          <button
            type="button"
            onClick={handleAcceptNecessary}
            className={styles.btnNecessary}
          >
            Accetta solo i cookies essenziali
          </button>

          <div className={styles.secondaryRow}>
            <button
              type="button"
              onClick={() => setIsCustomizing((prev) => !prev)}
              className={styles.btnCustomize}
            >
              {isCustomizing
                ? 'Nascondi dettagli'
                : 'Personalizza singole categorie'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}