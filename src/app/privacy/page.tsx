//src/app/privacy/page.tsx

'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useGeneral } from '../../context/GeneralContext';
import styles from './privacy.module.css';

interface OwnerFiscalInfo {
  businessName: string | null;
  vatNumber: string | null;
  fiscalCode: string | null;
  address: string | null;
  city: string | null;
  postalCode: string | null;
  province: string | null;
  phone: string | null;
  email: string | null;
  pec: string | null;
  sdiCode: string | null;
}

function formatOwnerAddress(owner: OwnerFiscalInfo | null): string | null {
  if (!owner) return null;
  const locality = [
    owner.postalCode,
    owner.city,
    owner.province ? `(${owner.province})` : null,
  ]
    .filter(Boolean)
    .join(' ');
  const full = [owner.address, locality].filter(Boolean).join(', ');
  return full || null;
}

export default function PrivacyPage() {
  const { generalData } = useGeneral();
  const [ownerInfo, setOwnerInfo] = useState<OwnerFiscalInfo | null>(null);

  useEffect(() => {
    let active = true;

    async function loadOwnerProfile() {
      try {
        const res = await fetch('/api/owner-profile', { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        if (active && json?.success && json?.profile) {
          setOwnerInfo(json.profile);
        }
      } catch {
        // Mantiene generalData come fallback
      }
    }

    loadOwnerProfile();
    return () => {
      active = false;
    };
  }, []);

  const businessName =
    ownerInfo?.businessName || generalData.restaurantName || 'Attività';
  const address =
    formatOwnerAddress(ownerInfo) || generalData.address || 'Non indicato';
  const phone = ownerInfo?.phone || generalData.phone || null;
  const email = ownerInfo?.email || generalData.email || 'Non indicata';

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Privacy Policy</h1>
        <p className={styles.subtitle}>
          Informativa sul trattamento dei dati personali per l&apos;utilizzo del
          sito e del servizio di ordinazione.
        </p>
      </header>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>1. Titolare del Trattamento</h2>
        <p className={styles.paragraph}>
          Il Titolare del trattamento dei dati personali è:
        </p>
        <div className={styles.ownerCard}>
          <span>
            <strong>Ragione sociale / Attività:</strong> {businessName}
          </span>
          <span>
            <strong>Indirizzo:</strong> {address}
          </span>
          {ownerInfo?.vatNumber && (
            <span>
              <strong>P.IVA:</strong> {ownerInfo.vatNumber}
            </span>
          )}
          {ownerInfo?.fiscalCode && (
            <span>
              <strong>Codice Fiscale:</strong> {ownerInfo.fiscalCode}
            </span>
          )}
          <span>
            <strong>Email:</strong> {email}
          </span>
          {ownerInfo?.pec && (
            <span>
              <strong>PEC:</strong> {ownerInfo.pec}
            </span>
          )}
          {ownerInfo?.sdiCode && (
            <span>
              <strong>Codice SDI:</strong> {ownerInfo.sdiCode}
            </span>
          )}
          {phone && (
            <span>
              <strong>Telefono:</strong> {phone}
            </span>
          )}
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>2. Dati Trattati</h2>
        <ul className={styles.list}>
          <li>
            <strong>Dati account e contatto:</strong> nome, email, numero di
            telefono e indirizzo di consegna (quando richiesto per il
            servizio).
          </li>
          <li>
            <strong>Dati d&apos;ordine:</strong> prodotti ordinati,
            personalizzazioni, modalità di ritiro/consegna, orari, coupon o
            raccolta punti.
          </li>
          <li>
            <strong>Dati tecnici e di sessione:</strong> informazioni
            necessarie all&apos;autenticazione, al ruolo utente, alla sicurezza
            e al carrello.
          </li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>3. Finalità e Base Giuridica</h2>
        <ul className={styles.list}>
          <li>
            Esecuzione degli ordini, gestione account e supporto clienti
            (erogazione del servizio richiesto).
          </li>
          <li>
            Adempimento di obblighi legali, contabili e fiscali applicabili.
          </li>
          <li>
            Sicurezza e funzionamento tecnico della piattaforma.
          </li>
          <li>
            Funzioni facoltative (preferenze, statistiche, marketing), solo
            previo consenso dell&apos;utente.
          </li>
        </ul>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>4. Conservazione e Diritti</h2>
        <p className={styles.paragraph}>
          I dati sono conservati per il tempo necessario all&apos;erogazione del
          servizio e al rispetto degli obblighi di legge. L&apos;utente può
          chiedere accesso, rettifica, cancellazione, limitazione o opporsi al
          trattamento, nonché revocare eventuali consensi opzionali,
          contattando il Titolare ai recapiti indicati nella sezione 1.
        </p>
      </section>

      <nav className={styles.footerNav} aria-label="Link informativi">
        <Link href="/cookie" className={styles.link}>
          Cookie Policy
        </Link>
        <Link href="/" className={styles.link}>
          Torna alla Home
        </Link>
      </nav>
    </main>
  );
}