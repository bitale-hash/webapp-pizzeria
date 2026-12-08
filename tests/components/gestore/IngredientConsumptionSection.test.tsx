//tests/components/gestore/IngredientConsumptionSection.test.tsx
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import IngredientConsumptionSection from '../../../src/components/gestore/Panoramica/IngredientConsumptionSection';

describe('Component IngredientConsumptionSection', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('carica i consumi, calcola il costo stimato e permette di cambiare periodo', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            consumptions: [
              {
                ingredient_id: 1,
                ingredient_name: 'farina tipo 00',
                totale_grammi_consumati: 2500,
                price_per_kg: 2,
              },
            ],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            consumptions: [],
          }),
          { status: 200 }
        )
      );

    render(<IngredientConsumptionSection />);

    await waitFor(() => {
      expect(screen.getByText('Farina tipo 00')).toBeInTheDocument();
      expect(screen.getByText('€ 5.00')).toBeInTheDocument();
      expect(screen.getByText('1 Ingredienti')).toBeInTheDocument();
    });

    const threeMonthsBtn = screen.getByRole('button', {
      name: /Ultimi 3 Mesi/i,
    });
    fireEvent.click(threeMonthsBtn);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenLastCalledWith(
        '/api/stats/ingredient-consumption?period=3months',
        { cache: 'no-store' }
      );
      expect(
        screen.getByText('Nessun consumo registrato per il periodo selezionato.')
      ).toBeInTheDocument();
    });
  });

  it('mostra un messaggio di errore se l’API fallisce', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: false,
          error: 'Database non disponibile',
        }),
        { status: 500 }
      )
    );

    render(<IngredientConsumptionSection />);

    await waitFor(() => {
      expect(
        screen.getByText('Errore: Database non disponibile')
      ).toBeInTheDocument();
    });
  });
});