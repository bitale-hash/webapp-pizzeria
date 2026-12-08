
//util/calendarUtils.ts

export interface CalendarException {
  id?: number;
  date: string;
  isClosed: boolean;
  hasLunch: boolean;
  lunchOpen?: string | null;
  lunchClose?: string | null;
  hasDinner: boolean;
  dinnerOpen?: string | null;
  dinnerClose?: string | null;
  reason?: string | null;
}

export interface StandardScheduleConfig {
  hasLunch: boolean;
  lunchOpen: string;
  lunchClose: string;
  hasDinner: boolean;
  dinnerOpen: string;
  dinnerClose: string;
}

const DAYS_MAP = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;

export const DEFAULT_SCHEDULE_CONFIG: StandardScheduleConfig = {
  hasLunch: true,
  lunchOpen: '12:00',
  lunchClose: '15:00',
  hasDinner: true,
  dinnerOpen: '19:00',
  dinnerClose: '23:00',
};

export function getDayData(
  dateString: string,
  dayOfWeekIndex: number,
  exceptions: CalendarException[],
  settings: Record<string, string>
): CalendarException {
  const found = exceptions.find((ex) => ex.date === dateString);
  if (found) return found;

  const dayKey = DAYS_MAP[dayOfWeekIndex];
  let standardConfig: StandardScheduleConfig = { ...DEFAULT_SCHEDULE_CONFIG };

  if (dayKey) {
    const rawSchedule = settings[`schedule_${dayKey}`];
    if (rawSchedule) {
      try {
        const parsed = JSON.parse(rawSchedule);
        standardConfig = {
          hasLunch: parsed.hasLunch ?? DEFAULT_SCHEDULE_CONFIG.hasLunch,
          lunchOpen: parsed.lunchOpen || DEFAULT_SCHEDULE_CONFIG.lunchOpen,
          lunchClose: parsed.lunchClose || DEFAULT_SCHEDULE_CONFIG.lunchClose,
          hasDinner: parsed.hasDinner ?? DEFAULT_SCHEDULE_CONFIG.hasDinner,
          dinnerOpen: parsed.dinnerOpen || DEFAULT_SCHEDULE_CONFIG.dinnerOpen,
          dinnerClose: parsed.dinnerClose || DEFAULT_SCHEDULE_CONFIG.dinnerClose,
        };
      } catch (e) {
        console.error(`Errore parsing JSON per schedule_${dayKey}:`, e);
      }
    }
  }

  const isClosedStandard = !standardConfig.hasLunch && !standardConfig.hasDinner;

  return {
    date: dateString,
    isClosed: isClosedStandard,
    hasLunch: standardConfig.hasLunch,
    lunchOpen: standardConfig.lunchOpen,
    lunchClose: standardConfig.lunchClose,
    hasDinner: standardConfig.hasDinner,
    dinnerOpen: standardConfig.dinnerOpen,
    dinnerClose: standardConfig.dinnerClose,
    reason: '',
  };
}