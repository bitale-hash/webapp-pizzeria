//tests/unit/calendar-utils.test.ts

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  getDayData,
  DEFAULT_SCHEDULE_CONFIG,
  type CalendarException,
} from '../../src/util/calendarUtils';

describe('calendarUtils - Unit Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('restituisce gli orari standard predefiniti quando non ci sono né eccezioni né settings', () => {
    const result = getDayData('2026-11-23', 0, [], {});

    expect(result).toEqual({
      date: '2026-11-23',
      isClosed: false,
      hasLunch: DEFAULT_SCHEDULE_CONFIG.hasLunch,
      lunchOpen: DEFAULT_SCHEDULE_CONFIG.lunchOpen,
      lunchClose: DEFAULT_SCHEDULE_CONFIG.lunchClose,
      hasDinner: DEFAULT_SCHEDULE_CONFIG.hasDinner,
      dinnerOpen: DEFAULT_SCHEDULE_CONFIG.dinnerOpen,
      dinnerClose: DEFAULT_SCHEDULE_CONFIG.dinnerClose,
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

  it('applica correttamente un singolo turno attivo (es. solo cena)', () => {
    const settings = {
      schedule_saturday: JSON.stringify({
        hasLunch: false,
        hasDinner: true,
        dinnerOpen: '19:30',
        dinnerClose: '23:30',
      }),
    };

    const result = getDayData('2026-12-05', 5, [], settings);

    expect(result.isClosed).toBe(false);
    expect(result.hasLunch).toBe(false);
    expect(result.hasDinner).toBe(true);
    expect(result.dinnerOpen).toBe('19:30');
    expect(result.dinnerClose).toBe('23:30');
  });

  it("dà priorità a un'eccezione straordinaria rispetto alla configurazione standard", () => {
    const exceptions: CalendarException[] = [
      {
        id: 7,
        date: '2026-12-25',
        isClosed: true,
        hasLunch: false,
        lunchOpen: null,
        lunchClose: null,
        hasDinner: false,
        dinnerOpen: null,
        dinnerClose: null,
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
  });
});