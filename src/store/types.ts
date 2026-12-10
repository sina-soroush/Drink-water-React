import type { DayKey } from '../lib/date';
import type { Unit } from '../lib/units';

export interface DrinkEntry {
  id: string;
  /** Epoch milliseconds. The local day is derived from it, never stored. */
  ts: number;
  ml: number;
}

/** The goal in effect from `from` onwards, until the next change. */
export interface GoalChange {
  from: DayKey;
  goalMl: number;
}

export type ThemeMode = 'light' | 'dark' | 'auto';

export const REMINDER_INTERVALS = [60, 90, 120, 180] as const;
export type ReminderInterval = (typeof REMINDER_INTERVALS)[number];

export interface ReminderSettings {
  enabled: boolean;
  intervalMin: ReminderInterval;
  startHour: number;
  endHour: number;
}

export interface Settings {
  /** Cup sizes in ml, 1 to MAX_CUPS items. */
  cups: number[];
  unit: Unit;
  theme: ThemeMode;
  reminders: ReminderSettings;
}

export interface PersistedState {
  version: 3;
  /** Sorted by `ts` ascending. */
  entries: DrinkEntry[];
  /** Sorted by `from`, never empty. */
  goals: GoalChange[];
  settings: Settings;
}

export const STATE_VERSION = 3;
export const DEFAULT_GOAL_ML = 2000;
export const MAX_CUPS = 6;
export const KEEP_DAYS = 400;
/** The first goal applies to every day before it, so lookups always find one. */
export const EPOCH_DAY: DayKey = '1970-01-01';

export const DEFAULT_SETTINGS: Settings = {
  cups: [150, 250, 330],
  unit: 'ml',
  theme: 'auto',
  reminders: { enabled: false, intervalMin: 120, startHour: 9, endHour: 21 },
};

export function createInitialState(goalMl: number = DEFAULT_GOAL_ML): PersistedState {
  return {
    version: STATE_VERSION,
    entries: [],
    goals: [{ from: EPOCH_DAY, goalMl }],
    settings: {
      ...DEFAULT_SETTINGS,
      cups: [...DEFAULT_SETTINGS.cups],
      reminders: { ...DEFAULT_SETTINGS.reminders },
    },
  };
}
