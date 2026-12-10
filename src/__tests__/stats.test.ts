import { atLocalHour, lastNDays } from '../lib/date';
import {
  computeStreaks,
  goalForDay,
  groupByWeek,
  rangeStats,
  summarizeDays,
  totalsByDay,
} from '../lib/stats';
import type { DrinkEntry, GoalChange } from '../store/types';

const drink = (day: string, ml: number, hour = 12): DrinkEntry => ({
  id: `${day}-${hour}-${ml}`,
  ts: atLocalHour(day, hour),
  ml,
});

const goals: GoalChange[] = [{ from: '1970-01-01', goalMl: 2000 }];

describe('totalsByDay', () => {
  it('groups by local day, including late-night drinks', () => {
    const totals = totalsByDay([drink('2026-01-01', 500, 23), drink('2026-01-02', 250, 0)]);
    expect(totals.get('2026-01-01')).toBe(500);
    expect(totals.get('2026-01-02')).toBe(250);
  });
});

describe('goalForDay', () => {
  const history: GoalChange[] = [
    { from: '1970-01-01', goalMl: 2000 },
    { from: '2026-01-10', goalMl: 2500 },
  ];

  it('keeps the old goal for days before a change', () => {
    expect(goalForDay(history, '2026-01-09')).toBe(2000);
  });

  it('uses the new goal from the change day on', () => {
    expect(goalForDay(history, '2026-01-10')).toBe(2500);
    expect(goalForDay(history, '2026-02-01')).toBe(2500);
  });
});

describe('summarizeDays', () => {
  it('includes days with no drinks as 0 ml', () => {
    const rows = summarizeDays([drink('2026-01-01', 2000)], goals, ['2026-01-01', '2026-01-02']);
    expect(rows).toEqual([
      { day: '2026-01-01', totalMl: 2000, goalMl: 2000, met: true },
      { day: '2026-01-02', totalMl: 0, goalMl: 2000, met: false },
    ]);
  });
});

describe('computeStreaks', () => {
  const met = (day: string) => drink(day, 2000);

  it('is zero with no entries', () => {
    expect(computeStreaks([], goals, '2026-01-05')).toEqual({ current: 0, best: 0 });
  });

  it('keeps the streak alive while today is still in progress', () => {
    const entries = [met('2026-01-03'), met('2026-01-04'), drink('2026-01-05', 500)];
    expect(computeStreaks(entries, goals, '2026-01-05')).toEqual({ current: 2, best: 2 });
  });

  it('counts today once its goal is met', () => {
    const entries = [met('2026-01-04'), met('2026-01-05')];
    expect(computeStreaks(entries, goals, '2026-01-05').current).toBe(2);
  });

  it('breaks on a missed day and remembers the best run', () => {
    const entries = [met('2026-01-01'), met('2026-01-02'), met('2026-01-03'), met('2026-01-05')];
    expect(computeStreaks(entries, goals, '2026-01-06')).toEqual({ current: 1, best: 3 });
  });

  it('judges each day by the goal it had', () => {
    const history: GoalChange[] = [
      { from: '1970-01-01', goalMl: 1500 },
      { from: '2026-01-02', goalMl: 3000 },
    ];
    const entries = [drink('2026-01-01', 1500), drink('2026-01-02', 2000)];
    expect(computeStreaks(entries, history, '2026-01-02')).toEqual({ current: 1, best: 1 });
  });
});

describe('rangeStats', () => {
  it('ignores the days before the first drink', () => {
    const entries = [drink('2026-01-06', 2000), drink('2026-01-07', 1000)];
    const days = summarizeDays(entries, goals, lastNDays(7, '2026-01-07'));
    expect(rangeStats(days, '2026-01-06')).toEqual({ averageMl: 1500, metDays: 1, trackedDays: 2 });
  });

  it('counts empty days after the first drink as 0 ml', () => {
    const entries = [drink('2026-01-05', 3000)];
    const days = summarizeDays(entries, goals, lastNDays(3, '2026-01-07'));
    expect(rangeStats(days, '2026-01-05')).toEqual({ averageMl: 1000, metDays: 1, trackedDays: 3 });
  });

  it('is all zeros before anything is logged in the range', () => {
    const days = summarizeDays([], goals, lastNDays(7, '2026-01-07'));
    expect(rangeStats(days, '2026-01-08')).toEqual({ averageMl: 0, metDays: 0, trackedDays: 0 });
  });
});

describe('groupByWeek', () => {
  // 2026-12-10 is a Thursday; its week starts on Monday 2026-12-07.
  const days = summarizeDays([], goals, lastNDays(12, '2026-12-10'));
  const groups = groupByWeek(days);

  it('splits Monday-to-Sunday weeks, newest week first', () => {
    expect(groups.map((g) => g.start)).toEqual(['2026-12-07', '2026-11-30', '2026-11-23']);
  });

  it('lists the days of each week newest first', () => {
    expect(groups[0]!.days.map((d) => d.day)).toEqual([
      '2026-12-10',
      '2026-12-09',
      '2026-12-08',
      '2026-12-07',
    ]);
    expect(groups[1]!.days).toHaveLength(7);
  });

  it('keeps a week that is only partly in range', () => {
    expect(groups[2]!.days.map((d) => d.day)).toEqual(['2026-11-29']);
  });

  it('returns nothing for no days', () => {
    expect(groupByWeek([])).toEqual([]);
  });
});
