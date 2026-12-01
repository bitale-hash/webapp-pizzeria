import React from 'react';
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
  return (
    <>
      <div className="cardBox">
        <h2 className="cardTitle">4. Social e Contatti</h2>
        <div className="flex flex-col gap-3">
          <label className="label">Link Facebook</label>
          <input
            type="text"
            value={facebook}
            onChange={(e) => setFacebook(e.target.value)}
            className={`input ${styles.presentationInput}`}
          />

          <label className="label">Link Instagram</label>
          <input
            type="text"
            value={instagram}
            onChange={(e) => setInstagram(e.target.value)}
            className={`input ${styles.presentationInput}`}
          />

          <label className="label">WhatsApp</label>
          <input
            type="text"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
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

          {footerLogo && (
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