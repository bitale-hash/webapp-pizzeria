//tests/components/client/CartCouponBox.test.tsx

import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CartCouponBox, {
  type AppliedCoupon,
} from '../../../src/components/client/sub-components/CartCouponBox';

describe('CartCouponBox', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('carica i coupon disponibili dal profilo escludendo quelli usati o scaduti e applica il coupon selezionato', async () => {
    const onApplyCoupon = vi.fn();

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            coupons: [
              {
                id: 'c1',
                code: 'BENVENUTO5',
                discountAmount: 5,
                minOrderAmount: 15,
                usedAt: null,
                expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
                couponTemplate: { title: 'Sconto Benvenuto' },
              },
              {
                id: 'c2',
                code: 'USATO10',
                discountAmount: 10,
                minOrderAmount: 0,
                usedAt: new Date().toISOString(),
              },
            ],
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            id: 'c1',
            code: 'BENVENUTO5',
            title: 'Sconto Benvenuto',
            discountAmount: 5,
            minOrderAmount: 15,
          },
        }),
      });

    render(
      <CartCouponBox
        orderSubtotal={25}
        appliedCoupon={null}
        onApplyCoupon={onApplyCoupon}
      />
    );

    const select = await screen.findByLabelText('I tuoi coupon disponibili');
    expect(screen.getByText(/BENVENUTO5/)).toBeInTheDocument();
    expect(screen.queryByText(/USATO10/)).not.toBeInTheDocument();

    fireEvent.change(select, { target: { value: 'BENVENUTO5' } });

    await waitFor(() => {
      expect(onApplyCoupon).toHaveBeenCalledWith({
        id: 'c1',
        code: 'BENVENUTO5',
        title: 'Sconto Benvenuto',
        discountAmount: 5,
        minOrderAmount: 15,
      });
    });
  });

  it('valida un codice inserito manualmente e mostra errore se l’API risponde negativamente', async () => {
    const onApplyCoupon = vi.fn();

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true, data: { coupons: [] } }),
      })
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          success: false,
          error: 'Codice coupon inesistente.',
        }),
      });

    render(
      <CartCouponBox
        orderSubtotal={20}
        appliedCoupon={null}
        onApplyCoupon={onApplyCoupon}
      />
    );

    const input = screen.getByLabelText('Codice coupon');
    fireEvent.change(input, { target: { value: 'errato' } });
    expect(input).toHaveValue('ERRATO');

    fireEvent.click(screen.getByRole('button', { name: 'Applica' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Codice coupon inesistente.');
    expect(onApplyCoupon).not.toHaveBeenCalled();
  });

  it('rimuove automaticamente un coupon applicato se il subtotale scende sotto minOrderAmount e permette la rimozione manuale', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: { coupons: [] } }),
    });

    const onApplyCoupon = vi.fn();
    const activeCoupon: AppliedCoupon = {
      id: 'c1',
      code: 'PIZZA5',
      title: '5€ di sconto',
      discountAmount: 5,
      minOrderAmount: 20,
    };

    const { rerender } = render(
      <CartCouponBox
        orderSubtotal={25}
        appliedCoupon={activeCoupon}
        onApplyCoupon={onApplyCoupon}
      />
    );

    expect(screen.getByText('-€5.00')).toBeInTheDocument();
    expect(screen.getByText('5€ di sconto')).toBeInTheDocument();

    // Rimozione manuale
    fireEvent.click(screen.getByRole('button', { name: 'Rimuovi' }));
    expect(onApplyCoupon).toHaveBeenCalledWith(null);

    onApplyCoupon.mockClear();

    // Rimozione automatica quando il subtotale scende a 12€ (< 20€)
    rerender(
      <CartCouponBox
        orderSubtotal={12}
        appliedCoupon={activeCoupon}
        onApplyCoupon={onApplyCoupon}
      />
    );

    await waitFor(() => {
      expect(onApplyCoupon).toHaveBeenCalledWith(null);
    });
    expect(screen.getByRole('alert')).toHaveTextContent(
      /Coupon PIZZA5 rimosso: spesa minima richiesta €20\.00\./i
    );
  });
});