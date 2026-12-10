import type { DrinkEntry, GoalChange } from '../store/types';
import { DEFAULT_GOAL_ML } from '../store/types';
import { addDays, dayKey, startOfWeek, type DayKey } from './date';

export function totalsByDay(entries: readonly DrinkEntry[]): Map<DayKey, number> {
  const totals = new Map<DayKey, number>();
  for (const entry of entries) {
    const key = dayKey(entry.ts);
    totals.set(key, (totals.get(key) ?? 0) + entry.ml);
  }
  return totals;
}

export function entriesForDay(entries: readonly DrinkEntry[], day: DayKey): DrinkEntry[] {
  return entries.filter((entry) => dayKey(entry.ts) === day);
}

/** The goal in effect on `day`: the last change dated on or before it. */
export function goalForDay(goals: readonly GoalChange[], day: DayKey): number {
  let goal = goals[0]?.goalMl ?? DEFAULT_GOAL_ML;
  for (const change of goals) {
    if (change.from <= day) goal = change.goalMl;
    else break;
  }
  return goal;
}

export interface DaySummary {
  day: DayKey;
  totalMl: number;
  goalMl: number;
  met: boolean;
}

export function summarizeDays(
  entries: readonly DrinkEntry[],
  goals: readonly GoalChange[],
  days: readonly DayKey[],
): DaySummary[] {
  const totals = totalsByDay(entries);
  return days.map((day) => {
    const totalMl = totals.get(day) ?? 0;
    const goalMl = goalForDay(goals, day);
    return { day, totalMl, goalMl, met: totalMl >= goalMl };
  });
}

export interface Streaks {
  current: number;
  best: number;
}

/**
 * Consecutive days on which the goal was met. Today still counts as "in progress":
 * if today's goal is not met yet, the current streak is the run ending yesterday.
 */
export function computeStreaks(
  entries: readonly DrinkEntry[],
  goals: readonly GoalChange[],
  today: DayKey,
): Streaks {
  if (entries.length === 0) return { current: 0, best: 0 };
  const totals = totalsByDay(entries);
  const met = (day: DayKey) => (totals.get(day) ?? 0) >= goalForDay(goals, day);

  let current = 0;
  let cursor = met(today) ? today : addDays(today, -1);
  while (met(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }

  let best = 0;
  let run = 0;
  const first = dayKey(entries[0]!.ts);
  for (let day = first; day <= today; day = addDays(day, 1)) {
    run = met(day) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { current, best: Math.max(best, current) };
}

export function average(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

export interface RangeStats {
  /** Mean daily total over the tracked days. */
  averageMl: number;
  metDays: number;
  trackedDays: number;
}

/**
 * Average and goal count over `days`, from `firstDay` on: days before the first drink
 * was logged would only pull the average down.
 */
export function rangeStats(days: readonly DaySummary[], firstDay: DayKey): RangeStats {
  const tracked = days.filter((d) => d.day >= firstDay);
  return {
    averageMl: average(tracked.map((d) => d.totalMl)),
    metDays: tracked.filter((d) => d.met).length,
    trackedDays: tracked.length,
  };
}

export interface WeekGroup {
  /** The Monday the week starts on, even when that day falls outside `days`. */
  start: DayKey;
  /** Newest first. */
  days: DaySummary[];
}

/** Groups days (oldest first) into Monday-to-Sunday weeks, newest week first. */
export function groupByWeek(days: readonly DaySummary[]): WeekGroup[] {
  const groups: WeekGroup[] = [];
  for (let i = days.length - 1; i >= 0; i--) {
    const summary = days[i]!;
    const start = startOfWeek(summary.day);
    const last = groups[groups.length - 1];
    if (last?.start === start) last.days.push(summary);
    else groups.push({ start, days: [summary] });
  }
  return groups;
}
