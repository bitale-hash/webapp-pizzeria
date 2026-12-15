// components/chi-siamo/InfoAndHoursSection.tsx
'use client';

import React from 'react';
import { useLanguage } from '../../../src/context/LanguageContext';
import styles from './chi-siamo.module.css';

export interface OpeningHourItem {
  day: string;
  isOpen: boolean;
  hours?: string;
}

export interface GeneralData {
  openingHours?: OpeningHourItem[];
  restaurantName?: string;
  address?: string;
  phone?: string;
  email?: string;
  facebook?: string;
  instagram?: string;
  whatsapp?: string;
}

interface Props {
  generalData?: GeneralData | null;
}

function sanitizeWhatsappPhone(rawPhone?: string): string {
  if (!rawPhone) return '';
  return rawPhone.replace(/\D/g, '');
}

export default function InfoAndHoursSection({ generalData }: Props) {
  const { t, translateDynamic } = useLanguage();
  const data = generalData ?? {};
  const openingHours = Array.isArray(data.openingHours) ? data.openingHours : [];
  const whatsappClean = sanitizeWhatsappPhone(data.whatsapp);
  const hasSocials = Boolean(data.facebook || data.instagram || whatsappClean);

  return (
    <section className={styles.infoSection}>
      <div className={styles.infoGrid}>
        {/* Tabella Orari */}
        <div className="cardBox">
          <h3 className="cardTitle">{t('chiSiamoOpeningHoursTitle')}</h3>
          {openingHours.length === 0 ? (
            <p className={styles.contactText}>{t('chiSiamoHoursUnavailable')}</p>
          ) : (
            <ul className={styles.hoursList}>
              {openingHours.map((item: OpeningHourItem) => (
                <li key={item.day} className={styles.hoursItem}>
                  <span>{translateDynamic(item.day).toUpperCase()}</span>
                  {item.isOpen ? (
                    <span className={styles.hoursOpen}>
                      {item.hours?.trim()
                        ? translateDynamic(item.hours.trim())
                        : t('chiSiamoOpenLabel')}
                    </span>
                  ) : (
                    <span className={styles.hoursClosed}>
                      {t('chiSiamoClosedLabel')}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Box Contatti */}
        <div className={`cardBox ${styles.contactsBox}`}>
          {data.restaurantName && (
            <h3 className={styles.restaurantHeading}>
              {translateDynamic(data.restaurantName)}
            </h3>
          )}
          {data.address && (
            <p className={styles.contactText}>📍 {data.address}</p>
          )}
          {data.phone && (
            <p className={styles.contactText}>📞 {data.phone}</p>
          )}
          {data.email && (
            <p className={styles.contactText}>✉️ {data.email}</p>
          )}

          {hasSocials && (
            <>
              <h4 className={styles.socialHeading}>
                {t('chiSiamoFollowSocials')}
              </h4>
              <div className={styles.socialContainer}>
                {data.facebook && (
                  <a
                    href={data.facebook}
                    target="_blank"
                    rel="noreferrer"
                    className={styles.socialBtnFacebook}
                  >
                    Facebook
                  </a>
                )}
                {data.instagram && (
                  <a
                    href={data.instagram}
                    target="_blank"
                    rel="noreferrer"
                    className={styles.socialBtnInstagram}
                  >
                    Instagram
                  </a>
                )}
                {whatsappClean && (
                  <a
                    href={`https://wa.me/${whatsappClean}`}
                    target="_blank"
                    rel="noreferrer"
                    className={styles.socialBtnWhatsapp}
                  >
                    WhatsApp
                  </a>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Mappa */}
      {data.address && (
        <div className={styles.mapWrapper}>
          <iframe
            title={t('chiSiamoMapTitle')}
            className={styles.mapIframe}
            loading="lazy"
            src={`https://maps.google.com/maps?q=${encodeURIComponent(
              data.address
            )}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
          />
        </div>
      )}
    </section>
  );
}