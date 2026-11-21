// src/components/admin/gestione-avanzata/CalendarManager.test.tsx

/*

-restituisce gli orari standard predefiniti quando non ci sono né eccezioni né settings
-applica la configurazione settimanale e segna isClosed se entrambi i turni sono disattivati
-dà priorità a un eccezione straordinaria rispetto alla configurazione standard
-gestisce in sicurezza un JSON non valido nelle settings senza bloccare il calcolo
-mostra il caricamento iniziale e poi renderizza i dati del calendario con eventuali eccezioni
-permette di cambiare mese, aprire il modale del giorno e salvare una modifica via POST

*/

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import CalendarManager from './CalendarManager';
import { getDayData, type CalendarException } from '../../../util/calendarUtils';

vi.mock('./sub-components/DayModal', () => ({
  default: ({
    selectedDayModal,
    setSelectedDayModal,
    onSave,
  }: {
    selectedDayModal: CalendarException;
    setSelectedDayModal: (day: CalendarException | null) => void;
    onSave: (finalData: CalendarException) => void;
  }) => (
    <div role="dialog" aria-label={`Configura Giorno: ${selectedDayModal.date}`}>
      <p>Modale per {selectedDayModal.date}</p>
      <button
        type="button"
        onClick={() =>
          onSave({
            ...selectedDayModal,
            isClosed: true,
            hasLunch: false,
            hasDinner: false,
            reason: 'Chiusura straordinaria test',
          })
        }
      >
        Simula Salva Chiusura
      </button>
      <button type="button" onClick={() => setSelectedDayModal(null)}>
        Chiudi
      </button>
    </div>
  ),
}));

const createFetchMock = (options?: {
  exceptions?: CalendarException[];
  settings?: Record<string, string>;
  postResponse?: (body: CalendarException) => Record<string, unknown>;
}) => {
  const exceptions = options?.exceptions ?? [];
  const settings = options?.settings ?? {};

  return vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    if (url.includes('/api/calendar') && init?.method === 'POST') {
      const parsedBody = JSON.parse(String(init.body)) as CalendarException;
      const payload = options?.postResponse
        ? options.postResponse(parsedBody)
        : {
            success: true,
            exception: {
              id: 101,
              ...parsedBody,
            },
          };

      return Promise.resolve({
        json: () => Promise.resolve(payload),
      });
    }

    if (url.includes('/api/calendar')) {
      return Promise.resolve({
        json: () => Promise.resolve({ success: true, exceptions }),
      });
    }

    if (url.includes('/api/settings')) {
      return Promise.resolve({
        json: () => Promise.resolve({ success: true, settings }),
      });
    }

    return Promise.resolve({
      json: () => Promise.resolve({ success: true }),
    });
  });
};

describe('getDayData - Unit Tests', () => {
  it('restituisce gli orari standard predefiniti quando non ci sono né eccezioni né settings', () => {
    const result = getDayData('2026-11-23', 0, [], {});

    expect(result).toEqual({
      date: '2026-11-23',
      isClosed: false,
      hasLunch: true,
      lunchOpen: '12:00',
      lunchClose: '15:00',
      hasDinner: true,
      dinnerOpen: '19:00',
      dinnerClose: '23:00',
      reason: '',
    });
  });

  it('applica la configurazione settimanale e segna isClosed se entrambi i turni sono disattivati', () => {
    const settings = {
      schedule_monday: JSON.stringify({
        hasLunch: false,
        lunchOpen: '12:00',
        lunchClose: '15:00',
        hasDinner: false,
        dinnerOpen: '19:00',
        dinnerClose: '23:00',
      }),
    };

    const result = getDayData('2026-11-23', 0, [], settings);

    expect(result.isClosed).toBe(true);
    expect(result.hasLunch).toBe(false);
    expect(result.hasDinner).toBe(false);
  });

  it('dà priorità a un eccezione straordinaria rispetto alla configurazione standard', () => {
    const exceptions: CalendarException[] = [
      {
        id: 7,
        date: '2026-12-25',
        isClosed: true,
        hasLunch: false,
        hasDinner: false,
        reason: 'Natale',
      },
    ];

    const settings = {
      schedule_friday: JSON.stringify({
        hasLunch: true,
        hasDinner: true,
      }),
    };

    const result = getDayData('2026-12-25', 4, exceptions, settings);

    expect(result.id).toBe(7);
    expect(result.isClosed).toBe(true);
    expect(result.reason).toBe('Natale');
  });

  it('gestisce in sicurezza un JSON non valido nelle settings senza bloccare il calcolo', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = getDayData('2026-11-24', 1, [], {
      schedule_tuesday: '{json-non-valido',
    });

    expect(result.isClosed).toBe(false);
    expect(result.hasLunch).toBe(true);
    expect(result.hasDinner).toBe(true);
    expect(errorSpy).toHaveBeenCalled();

    errorSpy.mockRestore();
  });
});

describe('CalendarManager - Integration Test', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mostra il caricamento iniziale e poi renderizza i dati del calendario con eventuali eccezioni', async () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const targetDate = `${year}-${month}-15`;

    global.fetch = createFetchMock({
      exceptions: [
        {
          id: 1,
          date: targetDate,
          isClosed: true,
          hasLunch: false,
          hasDinner: false,
          reason: 'Ferie invernali',
        },
      ],
      settings: {
        schedule_monday: JSON.stringify({
          hasLunch: false,
          hasDinner: false,
        }),
      },
    }) as unknown as typeof fetch;

    render(<CalendarManager />);

    expect(screen.getByText(/Caricamento calendario/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.queryByText(/Caricamento calendario/i)).not.toBeInTheDocument();
    });

    expect(screen.getByText(/Ferie invernali/i)).toBeInTheDocument();
    expect(screen.getAllByText('Chiuso').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Aperto').length).toBeGreaterThan(0);
  });

  it('permette di cambiare mese, aprire il modale del giorno e salvare una modifica via POST', async () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const selectedDate = `${year}-${month}-10`;

    const fetchMock = createFetchMock();
    global.fetch = fetchMock as unknown as typeof fetch;

    render(<CalendarManager />);

    await waitFor(() => {
      expect(screen.queryByText(/Caricamento calendario/i)).not.toBeInTheDocument();
    });

    const initialMonthHeading = screen.getByRole('heading', { level: 2 }).textContent;

    fireEvent.click(screen.getByRole('button', { name: /Mese Successivo/i }));
    expect(screen.getByRole('heading', { level: 2 }).textContent).not.toBe(initialMonthHeading);

    fireEvent.click(screen.getByRole('button', { name: /Mese Precedente/i }));
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(initialMonthHeading);

    fireEvent.click(screen.getByText('10'));

    expect(
      screen.getByRole('dialog', { name: new RegExp(selectedDate) })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Simula Salva Chiusura/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/calendar',
      expect.objectContaining({
        method: 'POST',
      })
    );

    await waitFor(() => {
      expect(screen.getByText(/Chiusura straordinaria test/i)).toBeInTheDocument();
    });
  });
});