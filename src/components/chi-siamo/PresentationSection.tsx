// components/chi-siamo/PresentationSection.tsx
'use client';

import React from 'react';
import { useLanguage } from '../../../src/context/LanguageContext';
import styles from './chi-siamo.module.css';

export interface GeneralData {
  title?: string;
  subtitle?: string;
  presentationImage?: string;
  restaurantName?: string;
  description?: string;
}

interface Props {
  generalData?: GeneralData | null;
}

export default function PresentationSection({ generalData }: Props) {
  const { t, translateDynamic } = useLanguage();
  const data = generalData ?? {};
  const trimmedName = data.restaurantName?.trim();
  const imageAlt = trimmedName
    ? t('chiSiamoImageAlt', { name: translateDynamic(trimmedName) })
    : t('chiSiamoDefaultVenueAlt');

  return (
    <section className={styles.presentationSection}>
      <div className={styles.presentationHeader}>
        {data.title && (
          <h1 className={styles.presentationTitle}>
            {translateDynamic(data.title)}
          </h1>
        )}
        {data.subtitle && (
          <p className={styles.presentationSubtitle}>
            {translateDynamic(data.subtitle)}
          </p>
        )}
      </div>

      <div className={styles.presentationGrid}>
        <div className={styles.imageWrapper}>
          {data.presentationImage ? (
            <img
              src={data.presentationImage}
              alt={imageAlt}
              className={styles.presentationImage}
            />
          ) : (
            <div className={styles.imagePlaceholder}>
              {t('chiSiamoNoImage')}
            </div>
          )}
        </div>
        <div className={styles.presentationContent}>
          {data.restaurantName && (
            <h2>{translateDynamic(data.restaurantName)}</h2>
          )}
          {data.description && <p>{translateDynamic(data.description)}</p>}
        </div>
      </div>
    </section>
  );
}