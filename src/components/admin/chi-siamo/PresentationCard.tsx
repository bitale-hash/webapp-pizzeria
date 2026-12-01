import React from 'react';
import styles from './AdminChiSiamo.module.css';

interface Props {
  title: string;
  setTitle: (v: string) => void;
  subtitle: string;
  setSubtitle: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  presentationImage: string;
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveImage: () => void;
}

export default function PresentationCard({
  title,
  setTitle,
  subtitle,
  setSubtitle,
  description,
  setDescription,
  presentationImage,
  onImageUpload,
  onRemoveImage,
}: Props) {
  return (
    <div className="cardBox">
      <h2 className="cardTitle">Sezione Presentazione</h2>
      <div className="flex flex-col gap-3">
        <label className="label">Titolo Principale</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={`input ${styles.presentationInput}`}
        />

        <label className="label">Sottotitolo</label>
        <input
          type="text"
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          className={`input ${styles.presentationInput}`}
        />

        <label className="label">Descrizione</label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={`textareaField ${styles.presentationInput}`}
        />

        <label htmlFor="presentation-image-input" className="label">
          Carica Immagine di Presentazione (.png, .jpg)
        </label>
        <input
          id="presentation-image-input"
          type="file"
          accept="image/png, image/jpeg, image/jpg"
          onChange={onImageUpload}
          className={`${styles.fileInput} ${styles.presentationInput}`}
        />

        {presentationImage && (
          <div className="flex flex-col gap-2">
            <div className={styles.imagePreviewWrapper}>
              <img
                src={presentationImage}
                alt="Anteprima"
                className={styles.imagePreview}
              />
            </div>
            <div>
              <button
                type="button"
                onClick={onRemoveImage}
                className={styles.removeImageButton}
              >
                🗑️ Rimuovi Immagine
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}