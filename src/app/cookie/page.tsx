//src/app/cookie/page.tsx

'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { OPEN_COOKIE_SETTINGS_EVENT } from '../../components/CookieBanner';
import {
  COOKIE_CONSENT_EVENT,
  readCookieConsent,
  type CookieConsentState,
} from '../../lib/cookieConsent';
import styles from './cookie.module.css';

export default function CookiePage() {
  const [consent, setConsent] = useState<CookieConsentState | null>(null);

  useEffect(() => {
    setConsent(readCookieConsent());

    const handleUpdate = (event: Event) => {
      const custom = event as CustomEvent<CookieConsentState>;
      setConsent(custom.detail ?? readCookieConsent());
    };

    window.addEventListener(COOKIE_CONSENT_EVENT, handleUpdate);
    return () => {
      window.removeEventListener(COOKIE_CONSENT_EVENT, handleUpdate);
    };
  }, []);

  const handleOpenCookieSettings = () => {
    window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Cookie Policy</h1>
        <p className={styles.subtitle}>
          Dettagli sui cookie e sull&apos;archiviazione locale utilizzati
          dall&apos;applicazione.
        </p>
      </header>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>1. Cosa sono i Cookie</h2>
        <p className={styles.paragraph}>
          I cookie e strumenti analoghi (come il localStorage del browser) sono
          piccoli dati memorizzati sul dispositivo dell&apos;utente per
          consentire il funzionamento del sito, mantenere attiva la sessione o,
          previo consenso, ricordare opzioni non essenziali.
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>2. Categorie di Cookie</h2>
        <div className={styles.categoryList}>
          <div className={styles.categoryItem}>
            <h3 className={styles.categoryHeading}>
              Necessari (sempre attivi)
            </h3>
            <p className={styles.categoryText}>
              Servono per sessione/autenticazione, sicurezza, gestione del
              carrello e registrazione delle preferenze sul consenso. Non
              richiedono consenso preventivo.
            </p>
          </div>

          <div className={styles.categoryItem}>
            <h3 className={styles.categoryHeading}>Preferenze (opzionali)</h3>
            <p className={styles.categoryText}>
              Consentono di ricordare impostazioni facoltative
              dell&apos;interfaccia.
            </p>
          </div>

          <div className={styles.categoryItem}>
            <h3 className={styles.categoryHeading}>Statistiche (opzionali)</h3>
            <p className={styles.categoryText}>
              Aiutano a comprendere in forma aggregata come vengono usate le
              pagine, solo previo consenso.
            </p>
          </div>

          <div className={styles.categoryItem}>
            <h3 className={styles.categoryHeading}>Marketing (opzionali)</h3>
            <p className={styles.categoryText}>
              Utilizzati per eventuali promozioni o contenuti mirati, solo
              previo consenso.
            </p>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>3. Gestisci Consenso</h2>
        <p className={styles.paragraph}>
          Puoi aggiornare in qualsiasi momento le tue scelte sulle categorie
          opzionali.
        </p>

        <div className={styles.consentBox}>
          <p className={styles.statusLabel}>
            <strong>Stato salvato:</strong>{' '}
            {consent
              ? `Necessari: Attivi · Preferenze: ${
                  consent.preferences ? 'Attivi' : 'Disattivi'
                } · Statistiche: ${
                  consent.analytics ? 'Attivi' : 'Disattivi'
                } · Marketing: ${consent.marketing ? 'Attivi' : 'Disattivi'}`
              : 'Nessuna scelta opzionale salvata (solo necessari attivi)'}
          </p>

          <button
            type="button"
            onClick={handleOpenCookieSettings}
            className={styles.settingsButton}
          >
            Impostazioni cookie
          </button>
        </div>
      </section>

      <nav className={styles.footerNav} aria-label="Link informativi">
        <Link href="/privacy" className={styles.link}>
          Privacy Policy
        </Link>
        <Link href="/" className={styles.link}>
          Torna alla Home
        </Link>
      </nav>
    </main>
  );
}