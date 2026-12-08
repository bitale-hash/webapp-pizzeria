//tests/components/admin/chi-siamo/InfoAndHoursCard.test.tsx

import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import InfoAndHoursCard from '../../../../src/components/admin/chi-siamo/InfoCard';

describe('InfoAndHoursCard', () => {
  const setRestaurantName = vi.fn();
  const setAddress = vi.fn();
  const setPhone = vi.fn();
  const setEmail = vi.fn();
  const setWebAppUrl = vi.fn();
  const setQrCodeUrl = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          webAppUrl: 'https://pizzeria.example.com',
          qrCodeUrl: 'https://pizzeria.example.com/qr.png',
        }),
      })
    );
  });

  it('aggiorna i campi anagrafici e carica i dati iniziali del QR da /api/general', async () => {
    render(
      <InfoAndHoursCard
        restaurantName="Da Cesare"
        setRestaurantName={setRestaurantName}
        address="Via Roma 1"
        setAddress={setAddress}
        phone="0832111222"
        setPhone={setPhone}
        email="info@cesare.it"
        setEmail={setEmail}
        webAppUrl=""
        setWebAppUrl={setWebAppUrl}
        qrCodeUrl=""
        setQrCodeUrl={setQrCodeUrl}
      />
    );

    await waitFor(() => {
      expect(setWebAppUrl).toHaveBeenCalledWith('https://pizzeria.example.com');
      expect(setQrCodeUrl).toHaveBeenCalledWith(
        'https://pizzeria.example.com/qr.png'
      );
    });

    fireEvent.change(screen.getByLabelText(/Nome Attività/i), {
      target: { value: 'Nuova Pizzeria' },
    });
    expect(setRestaurantName).toHaveBeenCalledWith('Nuova Pizzeria');

    fireEvent.change(screen.getByLabelText(/Indirizzo/i), {
      target: { value: 'Corso Garibaldi 10' },
    });
    expect(setAddress).toHaveBeenCalledWith('Corso Garibaldi 10');

    fireEvent.change(screen.getByLabelText(/Telefono/i), {
      target: { value: '0832999888' },
    });
    expect(setPhone).toHaveBeenCalledWith('0832999888');

    fireEvent.change(screen.getByLabelText(/Email/i), {
      target: { value: 'nuova@pizzeria.it' },
    });
    expect(setEmail).toHaveBeenCalledWith('nuova@pizzeria.it');
  });

  it('normalizza l’URL e genera il QR Code tramite POST /api/general', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            webAppUrl: 'https://pizzeria.bluese.com',
            qrCodeUrl: 'https://pizzeria.bluese.com/qr-generated.png',
          },
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <InfoAndHoursCard
        restaurantName="Da Cesare"
        setRestaurantName={setRestaurantName}
        address="Via Roma 1"
        setAddress={setAddress}
        phone="0832111222"
        setPhone={setPhone}
        email="info@cesare.it"
        setEmail={setEmail}
        webAppUrl="pizzeria.bluese.com"
        setWebAppUrl={setWebAppUrl}
        qrCodeUrl=""
        setQrCodeUrl={setQrCodeUrl}
      />
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Genera QR Code' })
    );

    await waitFor(() => {
      expect(setWebAppUrl).toHaveBeenCalledWith('https://pizzeria.bluese.com');
      expect(setQrCodeUrl).toHaveBeenCalledWith(
        'https://pizzeria.bluese.com/qr-generated.png'
      );
      expect(screen.getByRole('status')).toHaveTextContent(
        'Link e QR Code salvati sul database.'
      );
    });

    vi.unstubAllGlobals();
  });
});

