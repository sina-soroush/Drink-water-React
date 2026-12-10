import AsyncStorage from '@react-native-async-storage/async-storage';

import { atLocalHour, dayKey, isDayKey } from '../lib/date';
import { CUP_MAX_ML, CUP_MIN_ML, GOAL_MAX_ML, GOAL_MIN_ML } from '../lib/units';
import { pruneEntries } from './reducer';
import {
  createInitialState,
  DEFAULT_SETTINGS,
  MAX_CUPS,
  REMINDER_INTERVALS,
  type DrinkEntry,
  type GoalChange,
  type PersistedState,
  type Settings,
} from './types';

export const STORAGE_KEY = '@hydration/v3';
export const CORRUPT_KEY = '@hydration/v3.corrupt';

/** Keys written by v2 (glasses of 250 ml, UTC day keys). */
export const LEGACY_KEYS = {
  intake: '@waterIntake',
  goal: '@dailyGoal',
  lastDate: '@lastDate',
  history: '@history',
  theme: '@themeMode',
} as const;

const LEGACY_GLASS_ML = 250;

type LegacyValues = Partial<Record<keyof typeof LEGACY_KEYS, string | null>>;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isPositive = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0;

function parseJson(text: string | null | undefined): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Converts v2 storage into v3, or returns null when there is nothing to migrate. */
export function migrateLegacy(values: LegacyValues, now: Date = new Date()): PersistedState | null {
  const hasAny = Object.values(values).some((v) => v != null);
  if (!hasAny) return null;

  const goalGlasses = Number(values.goal);
  const state = createInitialState(
    isPositive(goalGlasses) ? goalGlasses * LEGACY_GLASS_ML : undefined,
  );
  const entries: DrinkEntry[] = [];
  const today = dayKey(now);

  const history = parseJson(values.history);
  if (Array.isArray(history)) {
    history.forEach((row, i) => {
      if (isObject(row) && isDayKey(row.date) && isPositive(row.glasses)) {
        const ts = atLocalHour(row.date, 12);
        entries.push({ id: `v2-h${i}-${row.date}`, ts, ml: row.glasses * LEGACY_GLASS_ML });
      }
    });
  }

  const intake = Number(values.intake);
  if (isPositive(intake)) {
    const lastDate = values.lastDate;
    const ts = isDayKey(lastDate) && lastDate !== today ? atLocalHour(lastDate, 12) : now.getTime();
    entries.push({ id: `v2-today-${ts}`, ts, ml: intake * LEGACY_GLASS_ML });
  }

  const theme = values.theme;
  if (theme === 'light' || theme === 'dark' || theme === 'auto') state.settings.theme = theme;

  state.entries = entries.sort((a, b) => a.ts - b.ts);
  return state;
}

function sanitizeSettings(raw: unknown): Settings {
  const s = isObject(raw) ? raw : {};
  const cups = Array.isArray(s.cups)
    ? s.cups
        .filter((c): c is number => isPositive(c) && c >= CUP_MIN_ML && c <= CUP_MAX_ML)
        .map(Math.round)
        .slice(0, MAX_CUPS)
    : [];
  const r = isObject(s.reminders) ? s.reminders : {};
  const hour = (v: unknown, fallback: number) =>
    Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 23 ? (v as number) : fallback;
  const defaults = DEFAULT_SETTINGS.reminders;
  return {
    cups: cups.length > 0 ? cups : [...DEFAULT_SETTINGS.cups],
    unit: s.unit === 'oz' ? 'oz' : 'ml',
    theme: s.theme === 'light' || s.theme === 'dark' ? s.theme : 'auto',
    reminders: {
      enabled: r.enabled === true,
      intervalMin: REMINDER_INTERVALS.find((i) => i === r.intervalMin) ?? defaults.intervalMin,
      startHour: hour(r.startHour, defaults.startHour),
      endHour: hour(r.endHour, defaults.endHour),
    },
  };
}

/** Accepts anything parsed from storage and returns a valid state, dropping bad rows. */
export function sanitizeState(raw: unknown): PersistedState {
  if (!isObject(raw)) return createInitialState();
  const entries = Array.isArray(raw.entries)
    ? raw.entries
        .filter(
          (e): e is DrinkEntry =>
            isObject(e) && typeof e.id === 'string' && isPositive(e.ts) && isPositive(e.ml),
        )
        .sort((a, b) => a.ts - b.ts)
    : [];
  const goals = Array.isArray(raw.goals)
    ? raw.goals
        .filter(
          (g): g is GoalChange =>
            isObject(g) &&
            isDayKey(g.from) &&
            isPositive(g.goalMl) &&
            g.goalMl >= GOAL_MIN_ML &&
            g.goalMl <= GOAL_MAX_ML,
        )
        .sort((a, b) => (a.from < b.from ? -1 : 1))
    : [];
  return {
    version: 3,
    entries,
    goals: goals.length > 0 ? goals : createInitialState().goals,
    settings: sanitizeSettings(raw.settings),
  };
}

export async function loadState(now: Date = new Date()): Promise<PersistedState> {
  const today = dayKey(now);
  const stored = await AsyncStorage.getItem(STORAGE_KEY);

  if (stored != null) {
    const parsed = parseJson(stored);
    if (parsed === undefined) {
      await AsyncStorage.setItem(CORRUPT_KEY, stored);
      return createInitialState();
    }
    const state = sanitizeState(parsed);
    return { ...state, entries: pruneEntries(state.entries, today) };
  }

  const legacyPairs = await AsyncStorage.multiGet(Object.values(LEGACY_KEYS));
  const legacyByKey = new Map(legacyPairs);
  const values: LegacyValues = Object.fromEntries(
    Object.entries(LEGACY_KEYS).map(([name, key]) => [name, legacyByKey.get(key) ?? null]),
  );
  const migrated = migrateLegacy(values, now);
  if (!migrated) return createInitialState();

  const state = { ...migrated, entries: pruneEntries(migrated.entries, today) };
  await saveState(state);
  await AsyncStorage.multiRemove(Object.values(LEGACY_KEYS));
  return state;
}

export async function saveState(state: PersistedState): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
