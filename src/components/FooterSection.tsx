//src/components/FooterSection.tsx
//src/components/FooterSection.tsx
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useGeneral } from '../context/GeneralContext';
import { useAuth } from '../context/AuthContext';
import { OPEN_COOKIE_SETTINGS_EVENT } from './CookieBanner';
import styles from './FooterSection.module.css';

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

const STAFF_ROLES = new Set([
  'admin',
  'gestore',
  'cameriere',
  'corriere',
  'pizzaiolo',
]);

function formatFiscalAddress(owner: OwnerFiscalInfo | null): string | null {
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

function getSafeExternalUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function getWhatsAppUrl(rawPhone?: string | null): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, '');
  return digits.length >= 6 ? `https://wa.me/${digits}` : null;
}

export default function FooterSection() {
  const { generalData } = useGeneral();
  const { user } = useAuth();
  const [ownerInfo, setOwnerInfo] = useState<OwnerFiscalInfo | null>(null);

  const isStaffUser = Boolean(
    user?.role && STAFF_ROLES.has(user.role.toLowerCase())
  );

  useEffect(() => {
    let active = true;

    async function loadOwnerInfo() {
      try {
        const res = await fetch('/api/owner-profile', { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        if (active && json?.success && json?.profile) {
          setOwnerInfo(json.profile);
        }
      } catch {
        // Mantiene fallback se owner-profile non è disponibile
      }
    }

    loadOwnerInfo();
    return () => {
      active = false;
    };
  }, []);

  const restaurantTitle =
    generalData.restaurantName || ownerInfo?.businessName || 'Pizzeria';
  const legalEntityName = ownerInfo?.businessName || restaurantTitle;

  // Dati operativi della pizzeria (da admin/chi-siamo)
  const pizzeriaAddress = generalData.address?.trim() || null;
  const pizzeriaPhone = generalData.phone?.trim() || null;
  const pizzeriaEmail = generalData.email?.trim() || null;
  const hasPizzeriaInfo = Boolean(
    pizzeriaAddress || pizzeriaPhone || pizzeriaEmail
  );

  // Dati fiscali e sede legale del proprietario (da admin/owner-profile)
  const ownerAddress = formatFiscalAddress(ownerInfo);
  const hasOwnerInfo = Boolean(
    ownerInfo?.businessName ||
      ownerAddress ||
      ownerInfo?.vatNumber ||
      ownerInfo?.fiscalCode ||
      ownerInfo?.pec ||
      ownerInfo?.sdiCode ||
      ownerInfo?.phone ||
      ownerInfo?.email
  );

  // Link social (mostrati comunque come anteprima se non ancora compilati)
  const facebookUrl = getSafeExternalUrl(generalData.facebook);
  const instagramUrl = getSafeExternalUrl(generalData.instagram);
  const whatsappUrl = getWhatsAppUrl(generalData.whatsapp);

  const handleOpenCookieSettings = () => {
    window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));
  };

  return (
    <footer className={styles.footer}>
      <div className={styles.container}>
        {/* Colonna 1: Brand */}
        <div className={styles.brandBlock}>
          {generalData.footerLogo && (
            <img
              src={generalData.footerLogo}
              alt={`Logo ${restaurantTitle}`}
              className={styles.logo}
            />
          )}
          <h3 className={styles.restaurantName}>{restaurantTitle}</h3>
          {ownerInfo?.businessName &&
            ownerInfo.businessName !== restaurantTitle && (
              <p className={styles.legalName}>{ownerInfo.businessName}</p>
            )}
        </div>

        {/* Colonna 2: Dati della Pizzeria */}
        <div className={styles.columnGroup}>
          <h4 className={styles.columnTitle}>Il Locale</h4>
          {hasPizzeriaInfo ? (
            <>
              {pizzeriaAddress && (
                <span className={styles.infoItem}>📍 {pizzeriaAddress}</span>
              )}
              {pizzeriaPhone && (
                <span className={styles.infoItem}>📞 {pizzeriaPhone}</span>
              )}
              {pizzeriaEmail && (
                <span className={styles.infoItem}>✉️ {pizzeriaEmail}</span>
              )}
            </>
          ) : (
            <span className={styles.emptyHint}>
              Recapiti del locale non ancora configurati.
            </span>
          )}
        </div>

        {/* Colonna 3: Dati Titolare / Fiscali */}
        <div className={styles.columnGroup}>
          <h4 className={styles.columnTitle}>Dati Titolare</h4>
          {hasOwnerInfo && ownerInfo ? (
            <>
              {ownerInfo.businessName && (
                <span className={styles.fiscalItem}>
                  <span className={styles.fiscalLabel}>Titolare:</span>
                  <strong className={styles.fiscalValue}>
                    {ownerInfo.businessName}
                  </strong>
                </span>
              )}
              {ownerAddress && (
                <span className={styles.fiscalItem}>
                  <span className={styles.fiscalLabel}>Sede:</span>
                  <strong className={styles.fiscalValue}>{ownerAddress}</strong>
                </span>
              )}
              {ownerInfo.vatNumber && (
                <span className={styles.fiscalItem}>
                  <span className={styles.fiscalLabel}>P.IVA:</span>
                  <strong className={styles.fiscalValue}>
                    {ownerInfo.vatNumber}
                  </strong>
                </span>
              )}
              {ownerInfo.fiscalCode && (
                <span className={styles.fiscalItem}>
                  <span className={styles.fiscalLabel}>C.F.:</span>
                  <strong className={styles.fiscalValue}>
                    {ownerInfo.fiscalCode}
                  </strong>
                </span>
              )}
              {ownerInfo.pec && (
                <span className={styles.fiscalItem}>
                  <span className={styles.fiscalLabel}>PEC:</span>
                  <strong className={styles.fiscalValue}>{ownerInfo.pec}</strong>
                </span>
              )}
              {ownerInfo.sdiCode && (
                <span className={styles.fiscalItem}>
                  <span className={styles.fiscalLabel}>SDI:</span>
                  <strong className={styles.fiscalValue}>
                    {ownerInfo.sdiCode}
                  </strong>
                </span>
              )}
              {ownerInfo.phone && (
                <span className={styles.fiscalItem}>
                  <span className={styles.fiscalLabel}>Tel.:</span>
                  <strong className={styles.fiscalValue}>
                    {ownerInfo.phone}
                  </strong>
                </span>
              )}
              {ownerInfo.email && (
                <span className={styles.fiscalItem}>
                  <span className={styles.fiscalLabel}>Email:</span>
                  <strong className={styles.fiscalValue}>
                    {ownerInfo.email}
                  </strong>
                </span>
              )}
            </>
          ) : (
            <span className={styles.emptyHint}>
              Dati fiscali non ancora configurati.
            </span>
          )}
        </div>

        {/* Colonna 4: Social */}
        <div className={styles.columnGroup}>
          <h4 className={styles.columnTitle}>Seguici</h4>
          <div className={styles.socials}>
            {facebookUrl ? (
              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialLink}
              >
                Facebook
              </a>
            ) : (
              <span
                className={styles.socialLinkPlaceholder}
                title="Link Facebook non ancora configurato"
                aria-disabled="true"
              >
                Facebook
              </span>
            )}

            {instagramUrl ? (
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialLink}
              >
                Instagram
              </a>
            ) : (
              <span
                className={styles.socialLinkPlaceholder}
                title="Link Instagram non ancora configurato"
                aria-disabled="true"
              >
                Instagram
              </span>
            )}

            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialLink}
              >
                WhatsApp
              </a>
            ) : (
              <span
                className={styles.socialLinkPlaceholder}
                title="Numero WhatsApp non ancora configurato"
                aria-disabled="true"
              >
                WhatsApp
              </span>
            )}
          </div>
        </div>
      </div>

      <div className={styles.bottomBar}>
        <p className={styles.copyright}>
          © {new Date().getFullYear()} {legalEntityName}. Tutti i diritti
          riservati.
        </p>

        <nav className={styles.legalBar} aria-label="Informazioni legali e cookie">
          <Link href="/privacy" className={styles.legalLink}>
            Privacy Policy
          </Link>
          <span className={styles.legalSeparator} aria-hidden="true">
            ·
          </span>
          <Link href="/cookie" className={styles.legalLink}>
            Cookie Policy
          </Link>
          {!isStaffUser && (
            <button
              type="button"
              onClick={handleOpenCookieSettings}
              className={styles.cookieSettingsBtn}
            >
              Impostazioni cookie
            </button>
          )}
        </nav>
      </div>
    </footer>
  );
}