//tests/components/chi-siamo/PresentationSection.test.tsx

import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import PresentationSection from '../../../src/components/chi-siamo/PresentationSection';

describe('PresentationSection', () => {
  it('renderizza titolo, sottotitolo, immagine, nome del locale e descrizione', () => {
    render(
      <PresentationSection
        generalData={{
          title: 'La Nostra Storia',
          subtitle: 'Tradizione e passione dal forno a legna',
          presentationImage: '/images/locale.jpg',
          restaurantName: 'Pizzeria Bella Napoli',
          description: 'Impasti a lunga lievitazione e ingredienti selezionati.',
        }}
      />
    );

    expect(
      screen.getByRole('heading', { name: 'La Nostra Storia' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Tradizione e passione dal forno a legna')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Immagine di Pizzeria Bella Napoli' })
    ).toHaveAttribute('src', '/images/locale.jpg');
    expect(
      screen.getByRole('heading', { name: 'Pizzeria Bella Napoli' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Impasti a lunga lievitazione e ingredienti selezionati.')
    ).toBeInTheDocument();
  });

  it('mostra il placeholder quando manca l’immagine e gestisce generalData nullo in sicurezza', () => {
    render(<PresentationSection generalData={null} />);

    expect(screen.getByText('Nessuna immagine')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});