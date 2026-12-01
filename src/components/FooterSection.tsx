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
  const locality = [owner.postalCode, owner.city, owner.province ? `(${owner.province})` : null]
    .filter(Boolean)
    .join(' ');
  const full = [owner.address, locality].filter(Boolean).join(', ');
  return full || null;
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
  const fiscalAddress = formatFiscalAddress(ownerInfo) || generalData.address || null;
  const contactPhone = ownerInfo?.phone || generalData.phone || null;
  const contactEmail = ownerInfo?.email || generalData.email || null;

  return (
    <footer className={styles.footer}>
      <div className={styles.container}>
        <div className={styles.brandBlock}>
          {generalData.footerLogo && (
            <img src={generalData.footerLogo} alt="Logo" className={styles.logo} />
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

        <div className={styles.fiscalGroup}>
          {ownerInfo?.vatNumber && (
            <span className={styles.fiscalItem}>
              P.IVA: <strong>{ownerInfo.vatNumber}</strong>
            </span>
          )}
          {ownerInfo?.fiscalCode && (
            <span className={styles.fiscalItem}>
              C.F.: <strong>{ownerInfo.fiscalCode}</strong>
            </span>
          )}
          {ownerInfo?.pec && (
            <span className={styles.fiscalItem}>
              PEC: <strong>{ownerInfo.pec}</strong>
            </span>
          )}
          {ownerInfo?.sdiCode && (
            <span className={styles.fiscalItem}>
              SDI: <strong>{ownerInfo.sdiCode}</strong>
            </span>
          )}
        </div>

        <div className={styles.socials}>
          {generalData.facebook && (
            <a
              href={generalData.facebook}
              target="_blank"
              rel="noreferrer"
              className={styles.socialLink}
            >
              Facebook
            </a>
          )}
          {generalData.instagram && (
            <a
              href={generalData.instagram}
              target="_blank"
              rel="noreferrer"
              className={styles.socialLink}
            >
              Instagram
            </a>
          )}
          {generalData.whatsapp && (
            <a
              href={`https://wa.me/${generalData.whatsapp}`}
              target="_blank"
              rel="noreferrer"
              className={styles.socialLink}
            >
              WhatsApp
            </a>
          )}
        </div>
      </div>

      <div className={styles.copyright}>
        © {new Date().getFullYear()} {displayName}. Tutti i diritti riservati.
      </div>
    </footer>
  );
}