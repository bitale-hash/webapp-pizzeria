//tests/components/chi-siamo/BookingSection.test.tsx

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import BookingSection from '../../../src/components/chi-siamo/BookingSection';

describe('BookingSection', () => {
  const onBooking = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renderizza titolo, descrizione, immagine di sfondo personalizzata e invoca onBooking al click', () => {
    const { container } = render(
      <BookingSection
        generalData={{
          bookingTitle: 'Cena nel weekend?',
          bookingDescription: 'Blocca subito il tuo posto in sala.',
          bookingBgImage: 'https://example.com/sala.jpg',
        }}
        onBooking={onBooking}
      />
    );

    expect(
      screen.getByRole('heading', { name: 'Cena nel weekend?' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Blocca subito il tuo posto in sala.')
    ).toBeInTheDocument();

    const section = container.querySelector('section');
    expect(section).toHaveStyle({
      '--booking-bg': 'url("https://example.com/sala.jpg")',
    });

    fireEvent.click(screen.getByRole('button', { name: 'PRENOTA ORA' }));
    expect(onBooking).toHaveBeenCalledTimes(1);
  });

  it('usa i valori di fallback quando generalData è nullo o incompleto', () => {
    const { container } = render(
      <BookingSection generalData={null} onBooking={onBooking} />
    );

    expect(
      screen.getByRole('heading', { name: 'Prenota il tuo tavolo' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Vivi l’esperienza della nostra pizzeria in sala o ordina comodamente.'
      )
    ).toBeInTheDocument();

    const section = container.querySelector('section');
    expect(section).toHaveStyle({
      '--booking-bg':
        'url("https://images.unsplash.com/photo-1517248135467-4c7edcad34c4")',
    });
  });
});