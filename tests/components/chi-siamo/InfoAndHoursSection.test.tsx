//tests/components/chi-siamo/InfoAndHoursSection.test.tsx

import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import InfoAndHoursSection from '../../../src/components/chi-siamo/InfoAndHoursSection';

describe('InfoAndHoursSection', () => {
  it('renderizza orari, contatti, link social con WhatsApp ripulito e mappa quando presente l’indirizzo', () => {
    render(
      <InfoAndHoursSection
        generalData={{
          restaurantName: 'Pizzeria Da Cesare',
          address: 'Via Roma 12, Lecce',
          phone: '+39 0832 123456',
          email: 'info@dacesare.it',
          facebook: 'https://facebook.com/dacesare',
          instagram: 'https://instagram.com/dacesare',
          whatsapp: '+39 333 123 4567',
          openingHours: [
            { day: 'lunedì', isOpen: false },
            { day: 'martedì', isOpen: true, hours: '19:00 - 23:30' },
          ],
        }}
      />
    );

    expect(
      screen.getByRole('heading', { name: 'Orari di Apertura' })
    ).toBeInTheDocument();
    expect(screen.getByText('LUNEDÌ')).toBeInTheDocument();
    expect(screen.getByText('CHIUSO')).toBeInTheDocument();
    expect(screen.getByText('MARTEDÌ')).toBeInTheDocument();
    expect(screen.getByText('19:00 - 23:30')).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: 'Pizzeria Da Cesare' })
    ).toBeInTheDocument();
    expect(screen.getByText(/Via Roma 12, Lecce/)).toBeInTheDocument();
    expect(screen.getByText(/\+39 0832 123456/)).toBeInTheDocument();
    expect(screen.getByText(/info@dacesare\.it/)).toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Facebook' })).toHaveAttribute(
      'href',
      'https://facebook.com/dacesare'
    );
    expect(screen.getByRole('link', { name: 'Instagram' })).toHaveAttribute(
      'href',
      'https://instagram.com/dacesare'
    );
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
      'href',
      'https://wa.me/393331234567'
    );

    const iframe = screen.getByTitle('Mappa Posizione');
    expect(iframe).toBeInTheDocument();
    expect(iframe).toHaveAttribute(
      'src',
      expect.stringContaining(encodeURIComponent('Via Roma 12, Lecce'))
    );
  });

  it('gestisce dati mancanti o nulli senza mostrare la mappa o i social', () => {
    render(<InfoAndHoursSection generalData={null} />);

    expect(screen.getByText('Orari non disponibili.')).toBeInTheDocument();
    expect(screen.queryByTitle('Mappa Posizione')).not.toBeInTheDocument();
    expect(screen.queryByText('SEGUICI SUI SOCIAL')).not.toBeInTheDocument();
  });
});