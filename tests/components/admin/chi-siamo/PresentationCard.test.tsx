//tests/components/admin/chi-siamo/PresentationCard.test.tsx

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import PresentationCard from '../../../../src/components/admin/chi-siamo/PresentationCard';

describe('PresentationCard', () => {
  const setTitle = vi.fn();
  const setSubtitle = vi.fn();
  const setDescription = vi.fn();
  const onImageUpload = vi.fn();
  const onRemoveImage = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('aggiorna titolo, sottotitolo e descrizione quando l’utente digita', () => {
    render(
      <PresentationCard
        title=""
        setTitle={setTitle}
        subtitle=""
        setSubtitle={setSubtitle}
        description=""
        setDescription={setDescription}
        presentationImage=""
        onImageUpload={onImageUpload}
        onRemoveImage={onRemoveImage}
      />
    );

    fireEvent.change(screen.getByLabelText(/Titolo Principale/i), {
      target: { value: 'La Nostra Storia' },
    });
    expect(setTitle).toHaveBeenCalledWith('La Nostra Storia');

    fireEvent.change(screen.getByLabelText(/Sottotitolo/i), {
      target: { value: 'Forno a legna dal 1998' },
    });
    expect(setSubtitle).toHaveBeenCalledWith('Forno a legna dal 1998');

    fireEvent.change(screen.getByLabelText(/Descrizione/i), {
      target: { value: 'Ingredienti locali selezionati.' },
    });
    expect(setDescription).toHaveBeenCalledWith(
      'Ingredienti locali selezionati.'
    );

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('gestisce upload, anteprima e rimozione dell’immagine di presentazione', () => {
    render(
      <PresentationCard
        title="La Nostra Storia"
        setTitle={setTitle}
        subtitle="Sottotitolo"
        setSubtitle={setSubtitle}
        description="Descrizione"
        setDescription={setDescription}
        presentationImage="https://example.com/hero.jpg"
        onImageUpload={onImageUpload}
        onRemoveImage={onRemoveImage}
      />
    );

    const previewImg = screen.getByRole('img', {
      name: 'Anteprima immagine di La Nostra Storia',
    });
    expect(previewImg).toBeInTheDocument();
    expect(previewImg).toHaveAttribute('src', 'https://example.com/hero.jpg');

    const fileInput = screen.getByLabelText(
      /Carica Immagine di Presentazione/i
    );
    const file = new File(['hero'], 'hero.jpg', { type: 'image/jpeg' });
    fireEvent.change(fileInput, { target: { files: [file] } });
    expect(onImageUpload).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Rimuovi Immagine' }));
    expect(onRemoveImage).toHaveBeenCalledTimes(1);
  });
});