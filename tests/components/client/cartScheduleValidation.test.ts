//tests/components/client/cartScheduleValidation.test.ts

import { describe, it, expect } from 'vitest';
import {
  parseTimeToMinutes,
  getLocalDateOnly,
  validateCalendarAndSchedule,
  type CalendarException,
} from '../../../src/components/client/sub-components/cartScheduleValidation';

describe('cartScheduleValidation', () => {
  it('converte correttamente orari 24h e AM/PM in minuti', () => {
    expect(parseTimeToMinutes('00:00')).toBe(0);
    expect(parseTimeToMinutes('12:30')).toBe(750);
    expect(parseTimeToMinutes('12:00 AM')).toBe(0);
    expect(parseTimeToMinutes('12:30 PM')).toBe(750);
    expect(parseTimeToMinutes('08:15 PM')).toBe(1215);
    expect(parseTimeToMinutes('')).toBe(0);
  });

  it('formatta la data locale in YYYY-MM-DD', () => {
    const sampleDate = new Date(2026, 11, 6, 11, 24);
    expect(getLocalDateOnly(sampleDate)).toBe('2026-12-06');
  });

  it('restituisce valido se non ci sono eccezioni per la data odierna', () => {
    const now = new Date(2026, 11, 6, 19, 30);
    const exceptions: CalendarException[] = [
      { date: '2026-12-25', isClosed: true, reason: 'Natale' },
    ];

    expect(validateCalendarAndSchedule('19:30', exceptions, now)).toEqual({
      isValid: true,
    });
  });

  it('blocca l’ordine in caso di chiusura straordinaria con o senza motivo', () => {
    const now = new Date(2026, 11, 6, 19, 30);

    const withReason: CalendarException[] = [
      { date: '2026-12-06T00:00:00.000Z', isClosed: true, reason: 'Inventario' },
    ];
    expect(validateCalendarAndSchedule('20:00', withReason, now)).toEqual({
      isValid: false,
      error: 'Chiuso straordinariamente: Inventario',
    });

    const withoutReason: CalendarException[] = [
      { date: '2026-12-06', isClosed: true },
    ];
    expect(validateCalendarAndSchedule('20:00', withoutReason, now)).toEqual({
      isValid: false,
      error: 'Il locale è chiuso in questa data (Chiusura straordinaria).',
    });
  });

  it('valida fasce pranzo/cena, orari oltre mezzanotte e ASAP', () => {
    const now = new Date(2026, 11, 6, 18, 0);
    const exceptions: CalendarException[] = [
      {
        date: '2026-12-06',
        isClosed: false,
        hasLunch: true,
        lunchOpen: '12:00',
        lunchClose: '14:30',
        hasDinner: true,
        dinnerOpen: '19:00',
        dinnerClose: '00:30',
      },
    ];

    expect(validateCalendarAndSchedule('12:45', exceptions, now)).toEqual({
      isValid: true,
    });
    expect(validateCalendarAndSchedule('23:45', exceptions, now)).toEqual({
      isValid: true,
    });
    expect(validateCalendarAndSchedule('00:15', exceptions, now)).toEqual({
      isValid: true,
    });
    expect(validateCalendarAndSchedule('ASAP', exceptions, now)).toEqual({
      isValid: true,
    });

    expect(validateCalendarAndSchedule('17:00', exceptions, now)).toEqual({
      isValid: false,
      error:
        'Orario selezionato fuori dalla fascia di apertura straordinaria prevista.',
    });
  });
});