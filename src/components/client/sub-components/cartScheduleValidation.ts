//src/components/client/sub-components/cartScheduleValidation.ts

export interface CalendarException {
  date: string;
  isClosed: boolean;
  reason?: string;
  hasLunch?: boolean;
  lunchOpen?: string;
  lunchClose?: string;
  hasDinner?: boolean;
  dinnerOpen?: string;
  dinnerClose?: string;
}

export interface ScheduleValidationResult {
  isValid: boolean;
  error?: string;
}

function toSafeDate(now?: Date): Date {
  if (now instanceof Date && !Number.isNaN(now.getTime())) {
    return now;
  }
  return new Date();
}

export function parseTimeToMinutes(t: string): number {
  if (!t || typeof t !== 'string') return 0;

  let timeString = t.trim().toUpperCase();
  if (!timeString) return 0;

  const isPM = timeString.includes('PM');
  const isAM = timeString.includes('AM');

  timeString = timeString.replace(/AM|PM/g, '').trim();
  const parts = timeString.split(':').map(Number);

  const rawH = parts[0];
  const rawM = parts[1];

  if (!Number.isFinite(rawH)) return 0;

  let h = Math.trunc(rawH);
  const m = Number.isFinite(rawM) ? Math.trunc(rawM) : 0;

  if (h < 0 || h > 23 || m < 0 || m > 59) {
    return 0;
  }

  if (isPM && h < 12) h += 12;
  if (isAM && h === 12) h = 0;

  return h * 60 + m;
}

function isWithinTimeWindow(
  targetMins: number,
  openStr?: string,
  closeStr?: string
): boolean {
  if (!openStr || !closeStr) return false;

  const startMins = parseTimeToMinutes(openStr);
  let endMins = parseTimeToMinutes(closeStr);

  // Gestisce chiusure oltre la mezzanotte (es. 20:00 -> 00:30)
  if (endMins < startMins) {
    endMins += 24 * 60;
    if (targetMins < startMins) {
      return targetMins + 24 * 60 >= startMins && targetMins + 24 * 60 <= endMins;
    }
  }

  return targetMins >= startMins && targetMins <= endMins;
}

export function getLocalDateOnly(now: Date = new Date()): string {
  const safeNow = toSafeDate(now);
  return `${safeNow.getFullYear()}-${String(safeNow.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(safeNow.getDate()).padStart(2, '0')}`;
}

export function validateCalendarAndSchedule(
  timeStr: string,
  exceptions: CalendarException[],
  now: Date = new Date()
): ScheduleValidationResult {
  const safeExceptions = Array.isArray(exceptions) ? exceptions : [];
  const localDateOnly = getLocalDateOnly(now);

  const exception = safeExceptions.find((ex) => {
    if (!ex?.date) return false;
    return String(ex.date).split('T')[0] === localDateOnly;
  });

  if (!exception) {
    return { isValid: true };
  }

  if (exception.isClosed) {
    return {
      isValid: false,
      error: exception.reason
        ? `Chiuso straordinariamente: ${exception.reason}`
        : 'Il locale è chiuso in questa data (Chiusura straordinaria).',
    };
  }

  if (timeStr && timeStr !== 'ASAP') {
    const targetMins = parseTimeToMinutes(timeStr);
    let inRange = false;

    if (exception.hasLunch) {
      inRange =
        inRange ||
        isWithinTimeWindow(targetMins, exception.lunchOpen, exception.lunchClose);
    }

    if (exception.hasDinner) {
      inRange =
        inRange ||
        isWithinTimeWindow(
          targetMins,
          exception.dinnerOpen,
          exception.dinnerClose
        );
    }

    if (!inRange) {
      return {
        isValid: false,
        error:
          'Orario selezionato fuori dalla fascia di apertura straordinaria prevista.',
      };
    }
  }

  return { isValid: true };
}