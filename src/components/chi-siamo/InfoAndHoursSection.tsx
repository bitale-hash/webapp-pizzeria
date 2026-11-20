// components/chi-siamo/InfoAndHoursSection.tsx
import React from 'react';
import styles from './chi-siamo.module.css';

interface OpeningHourItem {
  day: string;
  isOpen: boolean;
  hours?: string;
}

interface GeneralData {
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
  generalData: GeneralData;
}

export default function InfoAndHoursSection({ generalData }: Props) {
  return (
    <section className={styles.infoSection}>
      <div className={styles.infoGrid}>
        
        {/* Tabella Orari */}
        <div className="cardBox"> {/* Usiamo global.css */}
          <h3 className="cardTitle">Orari di Apertura</h3> {/* Usiamo global.css */}
          <ul className={styles.hoursList}>
            {(generalData.openingHours || []).map((item: OpeningHourItem) => (
              <li key={item.day} className={styles.hoursItem}>
                <span>{item.day.toUpperCase()}</span>
                {item.isOpen ? (
                  <span className={styles.hoursOpen}>{item.hours}</span>
                ) : (
                  <span className={styles.hoursClosed}>CHIUSO</span>
                )}
              </li>
            ))}
          </ul>
        </div>

        {/* Box Contatti */}
        <div className={`cardBox ${styles.contactsBox}`}> {/* Usiamo global.css */}
          <h3 className={styles.restaurantHeading}>{generalData.restaurantName}</h3>
          <p className={styles.contactText}>📍 {generalData.address}</p>
          <p className={styles.contactText}>📞 {generalData.phone}</p>
          <p className={styles.contactText}>✉️ {generalData.email}</p>
          
          <h4 className={styles.socialHeading}>SEGUICI SUI SOCIAL</h4>
          <div className={styles.socialContainer}>
            {generalData.facebook && <a href={generalData.facebook} target="_blank" rel="noreferrer" className={styles.socialBtnFacebook}>Facebook</a>}
            {generalData.instagram && <a href={generalData.instagram} target="_blank" rel="noreferrer" className={styles.socialBtnInstagram}>Instagram</a>}
            {generalData.whatsapp && <a href={`https://wa.me/${generalData.whatsapp}`} target="_blank" rel="noreferrer" className={styles.socialBtnWhatsapp}>WhatsApp</a>}
          </div>
        </div>

      </div>

      {/* Mappa */}
      {generalData.address && (
        <div className={styles.mapWrapper}>
          <iframe 
            title="Mappa Posizione"
            className={styles.mapIframe}
            loading="lazy" 
            src={`https://maps.google.com/maps?q=${encodeURIComponent(generalData.address)}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
          />
        </div>
      )}
    </section>
  );
}