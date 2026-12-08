//tests/components/admin/chi-siamo/SocialAndFooterCard.test.tsx

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import SocialAndFooterCard from '../../../../src/components/admin/chi-siamo/SocialAndFooterCard';

describe('SocialAndFooterCard', () => {
  const setFacebook = vi.fn();
  const setInstagram = vi.fn();
  const setWhatsapp = vi.fn();
  const onFooterLogoUpload = vi.fn();
  const onRemoveFooterLogo = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('aggiorna i campi social e WhatsApp quando l’utente digita', () => {
    render(
      <SocialAndFooterCard
        facebook=""
        setFacebook={setFacebook}
        instagram=""
        setInstagram={setInstagram}
        whatsapp=""
        setWhatsapp={setWhatsapp}
        footerLogo=""
        onFooterLogoUpload={onFooterLogoUpload}
        onRemoveFooterLogo={onRemoveFooterLogo}
      />
    );

    fireEvent.change(screen.getByLabelText(/Link Facebook/i), {
      target: { value: 'https://facebook.com/pizzeria' },
    });
    expect(setFacebook).toHaveBeenCalledWith('https://facebook.com/pizzeria');

    fireEvent.change(screen.getByLabelText(/Link Instagram/i), {
      target: { value: 'https://instagram.com/pizzeria' },
    });
    expect(setInstagram).toHaveBeenCalledWith('https://instagram.com/pizzeria');

    fireEvent.change(screen.getByLabelText(/WhatsApp/i), {
      target: { value: '+39 333 9876543' },
    });
    expect(setWhatsapp).toHaveBeenCalledWith('+39 333 9876543');

    expect(screen.queryByAltText('Anteprima Logo Footer')).not.toBeInTheDocument();
  });

  it('gestisce il caricamento e la rimozione del logo footer', () => {
    render(
      <SocialAndFooterCard
        facebook="https://facebook.com/pizzeria"
        setFacebook={setFacebook}
        instagram="https://instagram.com/pizzeria"
        setInstagram={setInstagram}
        whatsapp="+39 333 9876543"
        setWhatsapp={setWhatsapp}
        footerLogo="https://example.com/logo-footer.png"
        onFooterLogoUpload={onFooterLogoUpload}
        onRemoveFooterLogo={onRemoveFooterLogo}
      />
    );

    const previewImg = screen.getByAltText('Anteprima Logo Footer');
    expect(previewImg).toBeInTheDocument();
    expect(previewImg).toHaveAttribute(
      'src',
      'https://example.com/logo-footer.png'
    );

    const fileInput = screen.getByLabelText(
      /Carica Logo o Immagine Footer/i
    );
    const file = new File(['logo'], 'logo.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [file] } });
    expect(onFooterLogoUpload).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole('button', { name: 'Rimuovi Logo Footer' })
    );
    expect(onRemoveFooterLogo).toHaveBeenCalledTimes(1);
  });
});