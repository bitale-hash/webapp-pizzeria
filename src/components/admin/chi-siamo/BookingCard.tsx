//src/components/admin/chi-siamo/BookingCard.tsx
'use client';

import React, { useId } from 'react';
import styles from './AdminChiSiamo.module.css';

interface Props {
  bookingTitle: string;
  setBookingTitle: (v: string) => void;
  bookingDescription: string;
  setBookingDescription: (v: string) => void;
  bookingBgImage: string;
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveImage: () => void;
}

export default function BookingCard({
  bookingTitle,
  setBookingTitle,
  bookingDescription,
  setBookingDescription,
  bookingBgImage,
  onImageUpload,
  onRemoveImage,
}: Props) {
  const titleId = useId();
  const descriptionId = useId();

  const hasBookingBgImage = Boolean(
    bookingBgImage && bookingBgImage.trim().length > 0
  );
  const previewAlt = bookingTitle.trim()
    ? `Anteprima sfondo per ${bookingTitle.trim()}`
    : 'Anteprima Sfondo';

  return (
    <div className="cardBox">
      <h2 className="cardTitle">2. Sezione Prenotazione</h2>
      <div className="flex flex-col gap-3">
        <label htmlFor={titleId} className="label">
          Titolo Prenotazione
        </label>
        <input
          id={titleId}
          type="text"
          value={bookingTitle}
          onChange={(e) => setBookingTitle(e.target.value)}
          className={`input ${styles.presentationInput}`}
        />

        <label htmlFor={descriptionId} className="label">
          Descrizione
        </label>
        <textarea
          id={descriptionId}
          rows={2}
          value={bookingDescription}
          onChange={(e) => setBookingDescription(e.target.value)}
          className={`textareaField ${styles.presentationInput}`}
        />

        <label htmlFor="booking-bg-image-input" className="label">
          Carica Sfondo Banner (Background .png, .jpg)
        </label>
        <input
          id="booking-bg-image-input"
          type="file"
          accept="image/png, image/jpeg, image/jpg"
          onChange={onImageUpload}
          className={styles.fileInput}
        />

        {hasBookingBgImage && (
          <div className="flex flex-col gap-2">
            <div className={styles.imagePreviewWrapper}>
              <img
                src={bookingBgImage}
                alt={previewAlt}
                className={styles.imagePreview}
              />
            </div>
            <div>
              <button
                type="button"
                onClick={onRemoveImage}
                aria-label="Rimuovi Sfondo"
                className={styles.removeImageButton}
              >
                🗑️ Rimuovi Sfondo
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}