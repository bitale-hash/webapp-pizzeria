// components/chi-siamo/BookingSection.tsx
import React from 'react';
import styles from './chi-siamo.module.css';

interface GeneralData {
  bookingTitle?: string;
  bookingDescription?: string;
  bookingBgImage?: string;
}

interface Props {
  generalData: GeneralData;
  onBooking: () => void;
}

export default function BookingSection({ generalData, onBooking }: Props) {
  const bgImage = generalData.bookingBgImage || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4';

  return (
    <section 
      className={styles.bookingSection}
      style={{ '--booking-bg': `url(${bgImage})` } as React.CSSProperties}
    >
      <div className="container text-center">
        <h2 className="sectionTitle" style={{ fontSize: '2.5rem', marginBottom: '1rem', color: '#fff' }}>
          {generalData.bookingTitle}
        </h2>
        <p className="subtitle" style={{ fontSize: '1.2rem', marginBottom: '2.5rem', color: 'rgba(255, 255, 255, 0.9)' }}>
          {generalData.bookingDescription}
        </p>
        <button onClick={onBooking} type="button" className={styles.bookingButton}>
          PRENOTA ORA
        </button>
      </div>
    </section>
  );
}