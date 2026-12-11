//tests/components/FooterSection.test.tsx
import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import FooterSection from '../../src/components/FooterSection';
import { OPEN_COOKIE_SETTINGS_EVENT } from '../../src/components/CookieBanner';

let mockUser: { role?: string } | null = null;

const mockGeneralData = {
  restaurantName: 'Pizzeria Da Prova',
  address: 'Via Roma 10, Taviano',
  phone: '0833000000',
  email: 'locale@example.com',
  footerLogo: '',
  facebook: '',
  instagram: '',
  whatsapp: '',
};

vi.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser }),
}));

vi.mock('../../src/context/GeneralContext', () => ({
  useGeneral: () => ({ generalData: mockGeneralData }),
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

describe('FooterSection', () => {
  beforeEach(() => {
    mockUser = null;
    vi.restoreAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          profile: {
            businessName: 'Ragione Sociale S.r.l.',
            vatNumber: 'IT12345678901',
            fiscalCode: 'ABCDEF12G34H567I',
            address: 'Via Scategni 27',
            city: 'Taviano',
            postalCode: '73057',
            province: 'LE',
            phone: '3400000000',
            email: 'titolare@example.com',
            pec: 'pec@example.it',
            sdiCode: '0000000',
          },
        }),
      })
    );
  });

  it('mostra dati del locale, dati del titolare, link legali e bottone impostazioni cookie per visitatori e clienti', async () => {
    mockUser = { role: 'client' };
    render(<FooterSection />);

    expect(screen.getByText(/via roma 10, taviano/i)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /privacy policy/i })
    ).toHaveAttribute('href', '/privacy');
    expect(
      screen.getByRole('link', { name: /cookie policy/i })
    ).toHaveAttribute('href', '/cookie');

    const settingsBtn = screen.getByRole('button', {
      name: /impostazioni cookie/i,
    });
    expect(settingsBtn).toBeInTheDocument();

    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');
    fireEvent.click(settingsBtn);
    expect(dispatchSpy).toHaveBeenCalledWith(
      expect.objectContaining({ type: OPEN_COOKIE_SETTINGS_EVENT })
    );

    await waitFor(() => {
      expect(screen.getByText('IT12345678901')).toBeInTheDocument();
    });
  });

  it.each(['admin', 'gestore', 'cameriere', 'corriere', 'pizzaiolo'])(
    'nasconde il pulsante "Impostazioni cookie" per il ruolo %s',
    (role) => {
      mockUser = { role };
      render(<FooterSection />);

      expect(
        screen.queryByRole('button', { name: /impostazioni cookie/i })
      ).not.toBeInTheDocument();
    }
  );
});