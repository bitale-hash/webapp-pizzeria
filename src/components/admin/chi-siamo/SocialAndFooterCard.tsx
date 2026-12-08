//src/components/admin/chi-siamo/SocialAndFooterCard.tsx
'use client';

import React, { useId } from 'react';
import styles from './AdminChiSiamo.module.css';

interface Props {
  facebook: string;
  setFacebook: (v: string) => void;
  instagram: string;
  setInstagram: (v: string) => void;
  whatsapp: string;
  setWhatsapp: (v: string) => void;
  footerLogo: string;
  onFooterLogoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveFooterLogo: () => void;
}

export default function SocialAndFooterCard({
  facebook,
  setFacebook,
  instagram,
  setInstagram,
  whatsapp,
  setWhatsapp,
  footerLogo,
  onFooterLogoUpload,
  onRemoveFooterLogo,
}: Props) {
  const facebookId = useId();
  const instagramId = useId();
  const whatsappId = useId();

  const hasFooterLogo = Boolean(footerLogo && footerLogo.trim().length > 0);

  return (
    <>
      <div className="cardBox">
        <h2 className="cardTitle">4. Social e Contatti</h2>
        <div className="flex flex-col gap-3">
          <label htmlFor={facebookId} className="label">
            Link Facebook
          </label>
          <input
            id={facebookId}
            type="url"
            value={facebook}
            onChange={(e) => setFacebook(e.target.value)}
            placeholder="https://facebook.com/..."
            className={`input ${styles.presentationInput}`}
          />

          <label htmlFor={instagramId} className="label">
            Link Instagram
          </label>
          <input
            id={instagramId}
            type="url"
            value={instagram}
            onChange={(e) => setInstagram(e.target.value)}
            placeholder="https://instagram.com/..."
            className={`input ${styles.presentationInput}`}
          />

          <label htmlFor={whatsappId} className="label">
            WhatsApp
          </label>
          <input
            id={whatsappId}
            type="tel"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="+39 333 000 0000"
            className={`input ${styles.presentationInput}`}
          />
        </div>
      </div>

      <div className="cardBox">
        <h2 className="cardTitle">5. Sezione Logo / Immagine Footer</h2>
        <div className="flex flex-col gap-3">
          <label htmlFor="footer-logo-input" className="label">
            Carica Logo o Immagine Footer (.png, .jpg)
          </label>
          <input
            id="footer-logo-input"
            type="file"
            accept="image/png, image/jpeg, image/jpg"
            onChange={onFooterLogoUpload}
            className={styles.fileInput}
          />

          {hasFooterLogo && (
            <div className="flex flex-col gap-2">
              <div className={styles.imagePreviewWrapper}>
                <img
                  src={footerLogo}
                  alt="Anteprima Logo Footer"
                  className={styles.imagePreview}
                />
              </div>
              <div>
                <button
                  type="button"
                  onClick={onRemoveFooterLogo}
                  aria-label="Rimuovi Logo Footer"
                  className={styles.removeImageButton}
                >
                  🗑️ Rimuovi Logo Footer
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}