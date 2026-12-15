// components/chi-siamo/BookingSection.tsx
'use client';

import React from 'react';
import { useLanguage } from '../../../src/context/LanguageContext';
import styles from './chi-siamo.module.css';

export interface GeneralData {
  bookingTitle?: string;
  bookingDescription?: string;
  bookingBgImage?: string;
}

interface Props {
  generalData?: GeneralData | null;
  onBooking: () => void;
}

const DEFAULT_BOOKING_BG =
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4';

const TITLE_STYLE: React.CSSProperties = {
  fontSize: '2.5rem',
  marginBottom: '1rem',
  color: '#fff',
};

const DESCRIPTION_STYLE: React.CSSProperties = {
  fontSize: '1.2rem',
  marginBottom: '2.5rem',
  color: 'rgba(255, 255, 255, 0.9)',
};

function sanitizeCssUrl(url: string): string {
  const escaped = url.replace(/"/g, '%22').replace(/'/g, '%27');
  return `url("${escaped}")`;
}

export default function BookingSection({ generalData, onBooking }: Props) {
  const { t, translateDynamic } = useLanguage();
  const data = generalData ?? {};
  const bgImage = data.bookingBgImage?.trim() || DEFAULT_BOOKING_BG;
  const title = data.bookingTitle?.trim()
    ? translateDynamic(data.bookingTitle.trim())
    : t('chiSiamoDefaultBookingTitle');
  const description = data.bookingDescription?.trim()
    ? translateDynamic(data.bookingDescription.trim())
    : t('chiSiamoDefaultBookingDesc');

  const sectionStyle = {
    '--booking-bg': sanitizeCssUrl(bgImage),
  } as React.CSSProperties;

  return (
    <section className={styles.bookingSection} style={sectionStyle}>
      <div className="container text-center">
        <h2 className="sectionTitle" style={TITLE_STYLE}>
          {title}
        </h2>
        <p className="subtitle" style={DESCRIPTION_STYLE}>
          {description}
        </p>
        <button
          onClick={onBooking}
          type="button"
          className={styles.bookingButton}
        >
          {t('chiSiamoBookNowButton')}
        </button>
      </div>
    </section>
  );
}