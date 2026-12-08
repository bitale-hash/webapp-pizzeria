//tests/components/admin/chi-siamo/BookingCard.test.tsx

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import BookingCard from '../../../../src/components/admin/chi-siamo/BookingCard';

describe('BookingCard', () => {
  const setBookingTitle = vi.fn();
  const setBookingDescription = vi.fn();
  const onImageUpload = vi.fn();
  const onRemoveImage = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('aggiorna titolo e descrizione della sezione prenotazione quando l’utente digita', () => {
    render(
      <BookingCard
        bookingTitle=""
        setBookingTitle={setBookingTitle}
        bookingDescription=""
        setBookingDescription={setBookingDescription}
        bookingBgImage=""
        onImageUpload={onImageUpload}
        onRemoveImage={onRemoveImage}
      />
    );

    fireEvent.change(screen.getByLabelText(/Titolo Prenotazione/i), {
      target: { value: 'Prenota il tuo tavolo' },
    });
    expect(setBookingTitle).toHaveBeenCalledWith('Prenota il tuo tavolo');

    fireEvent.change(screen.getByLabelText(/Descrizione/i), {
      target: { value: 'Scegli data e orario in sala.' },
    });
    expect(setBookingDescription).toHaveBeenCalledWith(
      'Scegli data e orario in sala.'
    );

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('gestisce upload, anteprima e rimozione dello sfondo banner', () => {
    render(
      <BookingCard
        bookingTitle="Prenota il tuo tavolo"
        setBookingTitle={setBookingTitle}
        bookingDescription="Scegli data e orario in sala."
        setBookingDescription={setBookingDescription}
        bookingBgImage="https://example.com/banner.jpg"
        onImageUpload={onImageUpload}
        onRemoveImage={onRemoveImage}
      />
    );

    const previewImg = screen.getByRole('img', {
      name: 'Anteprima sfondo per Prenota il tuo tavolo',
    });
    expect(previewImg).toBeInTheDocument();
    expect(previewImg).toHaveAttribute('src', 'https://example.com/banner.jpg');

    const fileInput = screen.getByLabelText(/Carica Sfondo Banner/i);
    const file = new File(['banner'], 'banner.jpg', { type: 'image/jpeg' });
    fireEvent.change(fileInput, { target: { files: [file] } });
    expect(onImageUpload).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Rimuovi Sfondo' }));
    expect(onRemoveImage).toHaveBeenCalledTimes(1);
  });
});