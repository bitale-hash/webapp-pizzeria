//src/components/FooterSection.tsx
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useGeneral } from '../context/GeneralContext';
import { useAuth } from '../context/AuthContext';
import {
  useLanguage,
  translateMenuTextToEn,
  type ClientLang,
  type TranslationKey,
} from '../context/LanguageContext';
import { OPEN_COOKIE_SETTINGS_EVENT } from './CookieBanner';
import styles from './FooterSection.module.css';

const LANG_STORAGE_KEY = 'pizzeria_client_lang';
const LANG_CHANGE_EVENT = 'pizzeria-lang-change';

const FOOTER_TEXT: Record<ClientLang, Record<string, string>> = {
  it: {
    footerLogoAlt: 'Logo {name}',
    footerVenueTitle: 'Il Locale',
    footerVenueEmpty: 'Recapiti del locale non ancora configurati.',
    footerOwnerTitle: 'Dati Titolare',
    footerOwnerLabel: 'Titolare:',
    footerHeadquartersLabel: 'Sede:',
    footerVatLabel: 'P.IVA:',
    footerFiscalCodeLabel: 'C.F.:',
    footerPecLabel: 'PEC:',
    footerSdiLabel: 'SDI:',
    footerPhoneLabel: 'Tel.:',
    footerEmailLabel: 'Email:',
    footerOwnerEmpty: 'Dati fiscali non ancora configurati.',
    footerFollowTitle: 'Seguici',
    footerFacebookUnconfigured: 'Link Facebook non ancora configurato',
    footerInstagramUnconfigured: 'Link Instagram non ancora configurato',
    footerWhatsappUnconfigured: 'Numero WhatsApp non ancora configurato',
    footerRights: 'Tutti i diritti riservati.',
    footerLegalNavAria: 'Informazioni legali e cookie',
    footerPrivacyPolicy: 'Privacy Policy',
    footerCookiePolicy: 'Cookie Policy',
    footerCookieSettings: 'Impostazioni cookie',
  },
  en: {
    footerLogoAlt: '{name} Logo',
    footerVenueTitle: 'The Venue',
    footerVenueEmpty: 'Venue contact details are not configured yet.',
    footerOwnerTitle: 'Owner & Billing Info',
    footerOwnerLabel: 'Owner:',
    footerHeadquartersLabel: 'Address:',
    footerVatLabel: 'VAT:',
    footerFiscalCodeLabel: 'Tax ID:',
    footerPecLabel: 'PEC:',
    footerSdiLabel: 'SDI:',
    footerPhoneLabel: 'Tel.:',
    footerEmailLabel: 'Email:',
    footerOwnerEmpty: 'Billing details are not configured yet.',
    footerFollowTitle: 'Follow Us',
    footerFacebookUnconfigured: 'Facebook link not configured yet',
    footerInstagramUnconfigured: 'Instagram link not configured yet',
    footerWhatsappUnconfigured: 'WhatsApp number not configured yet',
    footerRights: 'All rights reserved.',
    footerLegalNavAria: 'Legal information and cookies',
    footerPrivacyPolicy: 'Privacy Policy',
    footerCookiePolicy: 'Cookie Policy',
    footerCookieSettings: 'Cookie settings',
  },
};

function readStoredLang(): ClientLang {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'en' ? 'en' : 'it';
  } catch {
    return 'it';
  }
}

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
  const { lang: contextLang } = useLanguage();
  const [guestOrClientLang, setGuestOrClientLang] = useState<ClientLang>('it');
  const [ownerInfo, setOwnerInfo] = useState<OwnerFiscalInfo | null>(null);

  const isStaffUser = Boolean(
    user?.role && STAFF_ROLES.has(user.role.toLowerCase())
  );

  useEffect(() => {
    if (isStaffUser) {
      setGuestOrClientLang('it');
      return;
    }

    setGuestOrClientLang(readStoredLang());

    const handleLangChange = (event: Event) => {
      const customEvent = event as CustomEvent<ClientLang>;
      if (customEvent?.detail === 'it' || customEvent?.detail === 'en') {
        setGuestOrClientLang(customEvent.detail);
      } else {
        setGuestOrClientLang(readStoredLang());
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.key === LANG_STORAGE_KEY) {
        setGuestOrClientLang(readStoredLang());
      }
    };

    window.addEventListener(LANG_CHANGE_EVENT, handleLangChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(LANG_CHANGE_EVENT, handleLangChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, [isStaffUser]);

  const activeLang: ClientLang = isStaffUser
    ? 'it'
    : guestOrClientLang === 'en' || contextLang === 'en'
      ? guestOrClientLang || contextLang
      : 'it';

  const t = (key: TranslationKey, params?: Record<string, string | number>) => {
    let text = FOOTER_TEXT[activeLang]?.[key] ?? FOOTER_TEXT.it[key] ?? key;
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      });
    }
    return text;
  };

  const localizeDynamic = (text?: string | null) => {
    if (!text) return '';
    return activeLang === 'en' ? translateMenuTextToEn(text) : text;
  };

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

  const pizzeriaAddress = generalData.address?.trim() || null;
  const pizzeriaPhone = generalData.phone?.trim() || null;
  const pizzeriaEmail = generalData.email?.trim() || null;
  const hasPizzeriaInfo = Boolean(
    pizzeriaAddress || pizzeriaPhone || pizzeriaEmail
  );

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
              alt={t('footerLogoAlt', { name: restaurantTitle })}
              className={styles.logo}
            />
          )}
          <h3 className={styles.restaurantName}>{restaurantTitle}</h3>
          {ownerInfo?.businessName &&
            ownerInfo.businessName !== restaurantTitle && (
              <p className={styles.legalName}>
                {localizeDynamic(ownerInfo.businessName)}
              </p>
            )}
        </div>

        {/* Colonna 2: Dati della Pizzeria */}
        <div className={styles.columnGroup}>
          <h4 className={styles.columnTitle}>{t('footerVenueTitle')}</h4>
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
            <span className={styles.emptyHint}>{t('footerVenueEmpty')}</span>
          )}
        </div>

        {/* Colonna 3: Dati Titolare / Fiscali */}
        <div className={styles.columnGroup}>
          <h4 className={styles.columnTitle}>{t('footerOwnerTitle')}</h4>
          {hasOwnerInfo && ownerInfo ? (
            <>
              {ownerInfo.businessName && (
                <span className={styles.fiscalItem}>
                  <span className={styles.fiscalLabel}>
                    {t('footerOwnerLabel')}
                  </span>
                  <strong className={styles.fiscalValue}>
                    {localizeDynamic(ownerInfo.businessName)}
                  </strong>
                </span>
              )}
              {ownerAddress && (
                <span className={styles.fiscalItem}>
                  <span className={styles.fiscalLabel}>
                    {t('footerHeadquartersLabel')}
                  </span>
                  <strong className={styles.fiscalValue}>{ownerAddress}</strong>
                </span>
              )}
              {ownerInfo.vatNumber && (
                <span className={styles.fiscalItem}>
                  <span className={styles.fiscalLabel}>
                    {t('footerVatLabel')}
                  </span>
                  <strong className={styles.fiscalValue}>
                    {ownerInfo.vatNumber}
                  </strong>
                </span>
              )}
              {ownerInfo.fiscalCode && (
                <span className={styles.fiscalItem}>
                  <span className={styles.fiscalLabel}>
                    {t('footerFiscalCodeLabel')}
                  </span>
                  <strong className={styles.fiscalValue}>
                    {ownerInfo.fiscalCode}
                  </strong>
                </span>
              )}
              {ownerInfo.pec && (
                <span className={styles.fiscalItem}>
                  <span className={styles.fiscalLabel}>
                    {t('footerPecLabel')}
                  </span>
                  <strong className={styles.fiscalValue}>{ownerInfo.pec}</strong>
                </span>
              )}
              {ownerInfo.sdiCode && (
                <span className={styles.fiscalItem}>
                  <span className={styles.fiscalLabel}>
                    {t('footerSdiLabel')}
                  </span>
                  <strong className={styles.fiscalValue}>
                    {ownerInfo.sdiCode}
                  </strong>
                </span>
              )}
              {ownerInfo.phone && (
                <span className={styles.fiscalItem}>
                  <span className={styles.fiscalLabel}>
                    {t('footerPhoneLabel')}
                  </span>
                  <strong className={styles.fiscalValue}>
                    {ownerInfo.phone}
                  </strong>
                </span>
              )}
              {ownerInfo.email && (
                <span className={styles.fiscalItem}>
                  <span className={styles.fiscalLabel}>
                    {t('footerEmailLabel')}
                  </span>
                  <strong className={styles.fiscalValue}>
                    {ownerInfo.email}
                  </strong>
                </span>
              )}
            </>
          ) : (
            <span className={styles.emptyHint}>{t('footerOwnerEmpty')}</span>
          )}
        </div>

        {/* Colonna 4: Social */}
        <div className={styles.columnGroup}>
          <h4 className={styles.columnTitle}>{t('footerFollowTitle')}</h4>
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
                title={t('footerFacebookUnconfigured')}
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
                title={t('footerInstagramUnconfigured')}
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
                title={t('footerWhatsappUnconfigured')}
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
          © {new Date().getFullYear()} {legalEntityName}. {t('footerRights')}
        </p>

        <nav
          className={styles.legalBar}
          aria-label={t('footerLegalNavAria')}
        >
          <Link href="/privacy" className={styles.legalLink}>
            {t('footerPrivacyPolicy')}
          </Link>
          <span className={styles.legalSeparator} aria-hidden="true">
            ·
          </span>
          <Link href="/cookie" className={styles.legalLink}>
            {t('footerCookiePolicy')}
          </Link>
          {!isStaffUser && (
            <button
              type="button"
              onClick={handleOpenCookieSettings}
              className={styles.cookieSettingsBtn}
            >
              {t('footerCookieSettings')}
            </button>
          )}
        </nav>
      </div>
    </footer>
  );
}