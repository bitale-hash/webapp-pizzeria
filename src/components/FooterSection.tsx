//src/components/FooterSection.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { useGeneral } from '../context/GeneralContext';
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
  const [ownerInfo, setOwnerInfo] = useState<OwnerFiscalInfo | null>(null);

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
        // Mantiene il fallback su generalData se non disponibile
      }
    }

    loadOwnerInfo();
    return () => {
      active = false;
    };
  }, []);

  const displayName =
    ownerInfo?.businessName || generalData.restaurantName || 'Pizzeria';
  const fiscalAddress =
    formatFiscalAddress(ownerInfo) || generalData.address || null;
  const contactPhone = ownerInfo?.phone || generalData.phone || null;
  const contactEmail = ownerInfo?.email || generalData.email || null;

  const facebookUrl = getSafeExternalUrl(generalData.facebook);
  const instagramUrl = getSafeExternalUrl(generalData.instagram);
  const whatsappUrl = getWhatsAppUrl(generalData.whatsapp);

  const hasInfoItems = Boolean(fiscalAddress || contactPhone || contactEmail);
  const hasFiscalItems = Boolean(
    ownerInfo?.vatNumber ||
      ownerInfo?.fiscalCode ||
      ownerInfo?.pec ||
      ownerInfo?.sdiCode
  );
  const hasSocials = Boolean(facebookUrl || instagramUrl || whatsappUrl);

  return (
    <footer className={styles.footer}>
      <div className={styles.container}>
        <div className={styles.brandBlock}>
          {generalData.footerLogo && (
            <img
              src={generalData.footerLogo}
              alt={`Logo ${displayName}`}
              className={styles.logo}
            />
          )}
          <h3 className={styles.restaurantName}>
            {generalData.restaurantName || displayName}
          </h3>
          {ownerInfo?.businessName &&
            generalData.restaurantName &&
            ownerInfo.businessName !== generalData.restaurantName && (
              <p className={styles.legalName}>{ownerInfo.businessName}</p>
            )}
        </div>

        {hasInfoItems && (
          <div className={styles.infoGroup}>
            {fiscalAddress && (
              <span className={styles.infoItem}>📍 {fiscalAddress}</span>
            )}
            {contactPhone && (
              <span className={styles.infoItem}>📞 {contactPhone}</span>
            )}
            {contactEmail && (
              <span className={styles.infoItem}>✉️ {contactEmail}</span>
            )}
          </div>
        )}

        {hasFiscalItems && ownerInfo && (
          <div className={styles.fiscalGroup}>
            {ownerInfo.vatNumber && (
              <span className={styles.fiscalItem}>
                P.IVA: <strong>{ownerInfo.vatNumber}</strong>
              </span>
            )}
            {ownerInfo.fiscalCode && (
              <span className={styles.fiscalItem}>
                C.F.: <strong>{ownerInfo.fiscalCode}</strong>
              </span>
            )}
            {ownerInfo.pec && (
              <span className={styles.fiscalItem}>
                PEC: <strong>{ownerInfo.pec}</strong>
              </span>
            )}
            {ownerInfo.sdiCode && (
              <span className={styles.fiscalItem}>
                SDI: <strong>{ownerInfo.sdiCode}</strong>
              </span>
            )}
          </div>
        )}

        {hasSocials && (
          <div className={styles.socials}>
            {facebookUrl && (
              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialLink}
              >
                Facebook
              </a>
            )}
            {instagramUrl && (
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialLink}
              >
                Instagram
              </a>
            )}
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialLink}
              >
                WhatsApp
              </a>
            )}
          </div>
        )}
      </div>

      <div className={styles.copyright}>
        © {new Date().getFullYear()} {displayName}. Tutti i diritti riservati.
      </div>
    </footer>
  );
}