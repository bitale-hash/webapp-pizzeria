//tests/context/GeneralContext.test

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { GeneralProvider, useGeneral } from '../../src/context/GeneralContext';

function GeneralConsumer() {
  const {
    generalData,
    isLoading,
    updateGeneralData,
    updateOpeningHour,
  } = useGeneral();
  const [saveError, setSaveError] = React.useState('');

  if (isLoading) return <div>Caricamento...</div>;

  return (
    <div>
      <div data-testid="restaurant-name">{generalData.restaurantName}</div>
      <div data-testid="monday-open">
        {String(generalData.openingHours[0]?.isOpen)}
      </div>
      <div data-testid="monday-hours">{generalData.openingHours[0]?.hours}</div>
      <div data-testid="save-error">{saveError}</div>

      <button
        type="button"
        onClick={async () => {
          setSaveError('');
          try {
            await updateGeneralData({ restaurantName: 'Pizzeria Nuova' });
          } catch (e: unknown) {
            setSaveError(e instanceof Error ? e.message : 'Errore');
          }
        }}
      >
        Aggiorna Nome
      </button>

      <button
        type="button"
        onClick={() => updateOpeningHour(0, true, '18:00 → 23:00')}
      >
        Apri Lunedì
      </button>
    </div>
  );
}

describe('GeneralContext', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lancia errore se useGeneral è usato fuori da GeneralProvider', () => {
    function Outside() {
      useGeneral();
      return null;
    }

    expect(() => render(<Outside />)).toThrow(
      "useGeneral deve essere usato all'interno di un GeneralProvider"
    );
  });

  it('carica i dati generali all’avvio e aggiorna nome e orario di apertura', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (method === 'GET' && url.includes('/api/general')) {
        return new Response(
          JSON.stringify({
            restaurantName: 'Antica Pizzeria',
            address: 'Via Roma 1',
          }),
          { status: 200 }
        );
      }

      if (method === 'POST' && url.includes('/api/general')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: { restaurantName: 'Pizzeria Nuova' },
          }),
          { status: 200 }
        );
      }

      return new Response(JSON.stringify({ success: false }), { status: 404 });
    });

    render(
      <GeneralProvider>
        <GeneralConsumer />
      </GeneralProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('restaurant-name')).toHaveTextContent(
        'Antica Pizzeria'
      );
      expect(screen.getByTestId('monday-open')).toHaveTextContent('false');
    });

    fireEvent.click(screen.getByText('Aggiorna Nome'));
    await waitFor(() => {
      expect(screen.getByTestId('restaurant-name')).toHaveTextContent(
        'Pizzeria Nuova'
      );
    });

    fireEvent.click(screen.getByText('Apri Lunedì'));
    await waitFor(() => {
      expect(screen.getByTestId('monday-open')).toHaveTextContent('true');
      expect(screen.getByTestId('monday-hours')).toHaveTextContent(
        '18:00 → 23:00'
      );
    });
  });

  it('propaga l’errore se POST /api/general fallisce', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_input, init) => {
      const method = init?.method ?? 'GET';
      if (method === 'GET') {
        return new Response(JSON.stringify({}), { status: 200 });
      }
      return new Response(
        JSON.stringify({ success: false, error: 'Salvataggio negato' }),
        { status: 403 }
      );
    });

    render(
      <GeneralProvider>
        <GeneralConsumer />
      </GeneralProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('monday-open')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Aggiorna Nome'));
    await waitFor(() => {
      expect(screen.getByTestId('save-error')).toHaveTextContent(
        'Salvataggio negato'
      );
    });
  });
});