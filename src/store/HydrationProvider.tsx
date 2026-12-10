import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';

import { dayKey, type DayKey } from '../lib/date';
import { computeStreaks, entriesForDay, goalForDay, type Streaks } from '../lib/stats';
import { loadState, saveState } from './persistence';
import { createEntryId, reducer, type Action, type StoreState, type UndoItem } from './reducer';
import { createInitialState, type DrinkEntry, type GoalChange, type Settings } from './types';

export interface AddResult {
  totalMl: number;
  /** True only the first time today's total reaches the goal in this session. */
  crossedGoal: boolean;
}

interface HydrationContextValue {
  today: DayKey;
  entries: DrinkEntry[];
  goals: GoalChange[];
  settings: Settings;
  todayEntries: DrinkEntry[];
  todayTotalMl: number;
  goalMl: number;
  streaks: Streaks;
  lastUndo: UndoItem | undefined;
  addDrink: (ml: number) => AddResult;
  removeDrink: (id: string) => void;
  undo: () => void;
  setGoal: (goalMl: number) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  resetAll: () => void;
}

const HydrationContext = createContext<HydrationContextValue | null>(null);

const DAY_CHECK_INTERVAL_MS = 30_000;

const initialStore: StoreState = { data: createInitialState(), undo: [], hydrated: false };

export function HydrationProvider({ children }: { children: React.ReactNode }) {
  const [state, rawDispatch] = useReducer(reducer, initialStore);
  const [today, setToday] = useState(() => dayKey());
  // Mirrors the reducer synchronously so two taps in the same frame see each other.
  const stateRef = useRef(state);
  const celebratedDayRef = useRef<DayKey | null>(null);

  const dispatch = useCallback((action: Action) => {
    stateRef.current = reducer(stateRef.current, action);
    rawDispatch(action);
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadState()
      .catch(() => createInitialState())
      .then((data) => {
        if (!cancelled) dispatch({ type: 'hydrate', data });
      });
    return () => {
      cancelled = true;
    };
  }, [dispatch]);

  useEffect(() => {
    if (state.hydrated) void saveState(state.data);
  }, [state.data, state.hydrated]);

  // Local midnight: an interval also covers clock and time-zone changes; AppState covers resume.
  useEffect(() => {
    const refresh = () => setToday(dayKey());
    const timer = setInterval(refresh, DAY_CHECK_INTERVAL_MS);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  const addDrink = useCallback(
    (ml: number): AddResult => {
      const now = Date.now();
      const day = dayKey(now);
      const { entries, goals } = stateRef.current.data;
      const goal = goalForDay(goals, day);
      const before = entriesForDay(entries, day).reduce((sum, e) => sum + e.ml, 0);
      const totalMl = before + ml;
      const crossedGoal = before < goal && totalMl >= goal && celebratedDayRef.current !== day;
      if (crossedGoal) celebratedDayRef.current = day;
      dispatch({ type: 'add', entry: { id: createEntryId(now), ts: now, ml } });
      setToday(day);
      return { totalMl, crossedGoal };
    },
    [dispatch],
  );

  const removeDrink = useCallback((id: string) => dispatch({ type: 'remove', id }), [dispatch]);
  const undo = useCallback(() => dispatch({ type: 'undo' }), [dispatch]);
  const setGoal = useCallback(
    (goalMl: number) => dispatch({ type: 'setGoal', goalMl, today: dayKey() }),
    [dispatch],
  );
  const updateSettings = useCallback(
    (patch: Partial<Settings>) => dispatch({ type: 'updateSettings', patch }),
    [dispatch],
  );
  const resetAll = useCallback(() => {
    celebratedDayRef.current = null;
    dispatch({ type: 'reset', today: dayKey() });
  }, [dispatch]);

  const { entries, goals, settings } = state.data;
  const todayEntries = useMemo(() => entriesForDay(entries, today), [entries, today]);
  const todayTotalMl = useMemo(() => todayEntries.reduce((s, e) => s + e.ml, 0), [todayEntries]);
  const goalMl = useMemo(() => goalForDay(goals, today), [goals, today]);
  const streaks = useMemo(() => computeStreaks(entries, goals, today), [entries, goals, today]);
  const lastUndo = state.undo[state.undo.length - 1];

  const value = useMemo<HydrationContextValue>(
    () => ({
      today,
      entries,
      goals,
      settings,
      todayEntries,
      todayTotalMl,
      goalMl,
      streaks,
      lastUndo,
      addDrink,
      removeDrink,
      undo,
      setGoal,
      updateSettings,
      resetAll,
    }),
    [
      today,
      entries,
      goals,
      settings,
      todayEntries,
      todayTotalMl,
      goalMl,
      streaks,
      lastUndo,
      addDrink,
      removeDrink,
      undo,
      setGoal,
      updateSettings,
      resetAll,
    ],
  );

  // Render nothing until storage is read, so the first frame never shows a false 0 ml.
  if (!state.hydrated) return null;
  return <HydrationContext.Provider value={value}>{children}</HydrationContext.Provider>;
}

export function useHydration(): HydrationContextValue {
  const ctx = useContext(HydrationContext);
  if (!ctx) throw new Error('useHydration must be used inside HydrationProvider');
  return ctx;
}
