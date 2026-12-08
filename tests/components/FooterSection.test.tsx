//tests/components/FooterSection.test.tsx
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import FooterSection from '../../src/components/FooterSection';

const mocks = vi.hoisted(() => ({
  useGeneral: vi.fn(),
}));

vi.mock('../../src/context/GeneralContext', () => ({
  useGeneral: () => mocks.useGeneral(),
}));

describe('Component FooterSection', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mocks.useGeneral.mockReturnValue({
      generalData: {
        restaurantName: 'Pizzeria Da Gino',
        address: 'Via Fallback 1',
        phone: '0833000000',
        email: 'info@fallback.it',
        facebook: 'https://facebook.com/dagino',
        instagram: 'https://instagram.com/dagino',
        whatsapp: '+39 333 123 4567',
        footerLogo: '/logo.png',
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mostra dati fiscali da /api/owner-profile, ragione sociale e link social sanitizzati', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          profile: {
            businessName: 'Da Gino S.r.l.',
            vatNumber: '01234567890',
            fiscalCode: '01234567890',
            address: 'Corso Roma 45',
            city: 'Taviano',
            postalCode: '73057',
            province: 'LE',
            phone: '0833999888',
            email: 'amministrazione@dagino.it',
            pec: 'dagino@pec.it',
            sdiCode: 'KRRH6B9',
          },
        }),
        { status: 200 }
      )
    );

    render(<FooterSection />);

    await waitFor(() => {
      expect(screen.getByText('Da Gino S.r.l.')).toBeInTheDocument();
      expect(screen.getAllByText('01234567890')).toHaveLength(2);
      expect(screen.getByText('dagino@pec.it')).toBeInTheDocument();
      expect(screen.getByText('KRRH6B9')).toBeInTheDocument();
    });

    expect(
      screen.getByText(/Corso Roma 45, 73057 Taviano \(LE\)/)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
      'href',
      'https://wa.me/393331234567'
    );
  });

  it('usa i dati di fallback di GeneralContext se /api/owner-profile non restituisce profilo', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ success: false }), { status: 404 })
    );

    render(<FooterSection />);

    await waitFor(() => {
      expect(screen.getByText('Pizzeria Da Gino')).toBeInTheDocument();
    });

    expect(screen.getByText(/Via Fallback 1/)).toBeInTheDocument();
    expect(screen.getByText(/0833000000/)).toBeInTheDocument();
    expect(screen.getByText(/info@fallback.it/)).toBeInTheDocument();
  });
});