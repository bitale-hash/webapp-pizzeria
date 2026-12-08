// components/chi-siamo/PresentationSection.tsx
import React from 'react';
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
  const data = generalData ?? {};
  const imageAlt = data.restaurantName?.trim()
    ? `Immagine di ${data.restaurantName.trim()}`
    : 'Locale';

  return (
    <section className={styles.presentationSection}>
      <div className={styles.presentationHeader}>
        {data.title && <h1 className={styles.presentationTitle}>{data.title}</h1>}
        {data.subtitle && (
          <p className={styles.presentationSubtitle}>{data.subtitle}</p>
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
            <div className={styles.imagePlaceholder}>Nessuna immagine</div>
          )}
        </div>
        <div className={styles.presentationContent}>
          {data.restaurantName && <h2>{data.restaurantName}</h2>}
          {data.description && <p>{data.description}</p>}
        </div>
      </div>
    </section>
  );
}