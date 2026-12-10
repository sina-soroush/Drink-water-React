import { addDays, dayKey, type DayKey } from '../lib/date';
import { clamp, GOAL_MAX_ML, GOAL_MIN_ML } from '../lib/units';
import { goalForDay } from '../lib/stats';
import { EPOCH_DAY, KEEP_DAYS, type DrinkEntry, type PersistedState, type Settings } from './types';

export type UndoItem = { kind: 'add'; entry: DrinkEntry } | { kind: 'remove'; entry: DrinkEntry };

export interface StoreState {
  data: PersistedState;
  /** Session-only; never persisted. */
  undo: UndoItem[];
  hydrated: boolean;
}

export type Action =
  | { type: 'hydrate'; data: PersistedState }
  | { type: 'add'; entry: DrinkEntry }
  | { type: 'remove'; id: string }
  | { type: 'undo' }
  | { type: 'setGoal'; goalMl: number; today: DayKey }
  | { type: 'updateSettings'; patch: Partial<Settings> }
  | { type: 'reset'; today: DayKey };

export const UNDO_LIMIT = 10;

export function createEntryId(ts: number): string {
  return `${ts.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Inserts while keeping `ts` order; appending is the common case. */
export function insertSorted(entries: readonly DrinkEntry[], entry: DrinkEntry): DrinkEntry[] {
  const index = entries.findIndex((e) => e.ts > entry.ts);
  if (index === -1) return [...entries, entry];
  return [...entries.slice(0, index), entry, ...entries.slice(index)];
}

export function pruneEntries(
  entries: readonly DrinkEntry[],
  today: DayKey,
  keepDays: number = KEEP_DAYS,
): DrinkEntry[] {
  const oldest = addDays(today, -(keepDays - 1));
  return entries.filter((e) => dayKey(e.ts) >= oldest);
}

const pushUndo = (undo: UndoItem[], item: UndoItem) => [...undo, item].slice(-UNDO_LIMIT);

export function reducer(state: StoreState, action: Action): StoreState {
  const { data } = state;
  switch (action.type) {
    case 'hydrate':
      return { data: action.data, undo: [], hydrated: true };

    case 'add':
      return {
        ...state,
        data: { ...data, entries: insertSorted(data.entries, action.entry) },
        undo: pushUndo(state.undo, { kind: 'add', entry: action.entry }),
      };

    case 'remove': {
      const entry = data.entries.find((e) => e.id === action.id);
      if (!entry) return state;
      return {
        ...state,
        data: { ...data, entries: data.entries.filter((e) => e.id !== action.id) },
        undo: pushUndo(state.undo, { kind: 'remove', entry }),
      };
    }

    case 'undo': {
      const last = state.undo[state.undo.length - 1];
      if (!last) return state;
      const entries =
        last.kind === 'add'
          ? data.entries.filter((e) => e.id !== last.entry.id)
          : insertSorted(data.entries, last.entry);
      return { ...state, data: { ...data, entries }, undo: state.undo.slice(0, -1) };
    }

    case 'setGoal': {
      const goalMl = Math.round(clamp(action.goalMl, GOAL_MIN_ML, GOAL_MAX_ML));
      if (goalForDay(data.goals, action.today) === goalMl) return state;
      // Past days keep the goal they had; today and later use the new one.
      const goals = [
        ...data.goals.filter((g) => g.from < action.today),
        { from: action.today, goalMl },
      ];
      return { ...state, data: { ...data, goals } };
    }

    case 'updateSettings':
      return { ...state, data: { ...data, settings: { ...data.settings, ...action.patch } } };

    case 'reset': {
      const goalMl = goalForDay(data.goals, action.today);
      return {
        ...state,
        data: { ...data, entries: [], goals: [{ from: EPOCH_DAY, goalMl }] },
        undo: [],
      };
    }
  }
}
