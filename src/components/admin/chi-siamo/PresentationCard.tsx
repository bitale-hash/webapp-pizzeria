//src/components/admin/chi-siamo/PresentationCard.tsx

'use client';

import React, { useId } from 'react';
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
  const titleId = useId();
  const subtitleId = useId();
  const descriptionId = useId();

  const hasPresentationImage = Boolean(
    presentationImage && presentationImage.trim().length > 0
  );
  const previewAlt = title.trim()
    ? `Anteprima immagine di ${title.trim()}`
    : 'Anteprima immagine di presentazione';

  return (
    <div className="cardBox">
      <h2 className="cardTitle">Sezione Presentazione</h2>
      <div className="flex flex-col gap-3">
        <label htmlFor={titleId} className="label">
          Titolo Principale
        </label>
        <input
          id={titleId}
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={`input ${styles.presentationInput}`}
        />

        <label htmlFor={subtitleId} className="label">
          Sottotitolo
        </label>
        <input
          id={subtitleId}
          type="text"
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          className={`input ${styles.presentationInput}`}
        />

        <label htmlFor={descriptionId} className="label">
          Descrizione
        </label>
        <textarea
          id={descriptionId}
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

        {hasPresentationImage && (
          <div className="flex flex-col gap-2">
            <div className={styles.imagePreviewWrapper}>
              <img
                src={presentationImage}
                alt={previewAlt}
                className={styles.imagePreview}
              />
            </div>
            <div>
              <button
                type="button"
                onClick={onRemoveImage}
                aria-label="Rimuovi Immagine"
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