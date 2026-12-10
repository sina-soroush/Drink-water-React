import {
  addDays,
  dayKey,
  formatDayRange,
  lastNDays,
  msUntilNextMidnight,
  parseDayKey,
  startOfWeek,
  weekLabel,
} from '../lib/date';

describe('dayKey', () => {
  it('uses the local calendar date, not UTC', () => {
    // 00:30 local is still "yesterday" in UTC for any zone east of Greenwich.
    expect(dayKey(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('round-trips through parseDayKey at local midnight', () => {
    const d = parseDayKey('2026-03-29');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 2, 29, 0]);
    expect(dayKey(d)).toBe('2026-03-29');
  });

  it('rejects malformed keys', () => {
    expect(() => parseDayKey('2026-3-1')).toThrow();
  });
});

describe('addDays', () => {
  it('crosses month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('stays on calendar days across a DST change', () => {
    // Europe switches to summer time on the last Sunday of March.
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
  });
});

describe('lastNDays', () => {
  it('returns oldest first and ends on the given day', () => {
    expect(lastNDays(3, '2026-01-02')).toEqual(['2025-12-31', '2026-01-01', '2026-01-02']);
  });
});

describe('startOfWeek', () => {
  // 2026-12-07 is a Monday.
  it('returns the Monday of the week', () => {
    expect(startOfWeek('2026-12-10')).toBe('2026-12-07');
    expect(startOfWeek('2026-12-07')).toBe('2026-12-07');
  });

  it('puts Sunday at the end of the week, not the start', () => {
    expect(startOfWeek('2026-12-13')).toBe('2026-12-07');
  });

  it('crosses a year boundary', () => {
    expect(startOfWeek('2027-01-01')).toBe('2026-12-28');
  });
});

describe('weekLabel', () => {
  it('names this week and last week', () => {
    expect(weekLabel('2026-12-07', '2026-12-10')).toBe('This week');
    expect(weekLabel('2026-11-30', '2026-12-10')).toBe('Last week');
  });

  it('treats Monday as the first day of this week', () => {
    expect(weekLabel('2026-12-07', '2026-12-07')).toBe('This week');
    expect(weekLabel('2026-11-30', '2026-12-07')).toBe('Last week');
  });

  it('shows the dates of older weeks, Monday to Sunday', () => {
    expect(weekLabel('2026-11-23', '2026-12-10')).toBe(formatDayRange('2026-11-23', '2026-11-29'));
  });
});

describe('msUntilNextMidnight', () => {
  it('counts to the next local midnight', () => {
    expect(msUntilNextMidnight(new Date(2026, 5, 10, 23, 59, 0))).toBe(60_000);
  });
});
