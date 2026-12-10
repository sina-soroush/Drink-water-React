import { atLocalHour } from '../lib/date';
import { insertSorted, pruneEntries, reducer, UNDO_LIMIT, type StoreState } from '../store/reducer';
import { createInitialState, type DrinkEntry } from '../store/types';

const entry = (id: string, ts: number, ml = 250): DrinkEntry => ({ id, ts, ml });
const fresh = (): StoreState => ({ data: createInitialState(), undo: [], hydrated: true });

describe('add / remove / undo', () => {
  it('adds an entry and undoes it', () => {
    const s1 = reducer(fresh(), { type: 'add', entry: entry('a', 1) });
    expect(s1.data.entries).toHaveLength(1);
    const s2 = reducer(s1, { type: 'undo' });
    expect(s2.data.entries).toHaveLength(0);
    expect(s2.undo).toHaveLength(0);
  });

  it('removes an entry and undo puts it back in time order', () => {
    let s = fresh();
    s = reducer(s, { type: 'add', entry: entry('a', 1) });
    s = reducer(s, { type: 'add', entry: entry('b', 2) });
    s = reducer(s, { type: 'add', entry: entry('c', 3) });
    s = reducer(s, { type: 'remove', id: 'b' });
    expect(s.data.entries.map((e) => e.id)).toEqual(['a', 'c']);
    s = reducer(s, { type: 'undo' });
    expect(s.data.entries.map((e) => e.id)).toEqual(['a', 'b', 'c']);
  });

  it('ignores removing an unknown id', () => {
    const s = fresh();
    expect(reducer(s, { type: 'remove', id: 'nope' })).toBe(s);
  });

  it('caps the undo stack', () => {
    let s = fresh();
    for (let i = 0; i < UNDO_LIMIT + 5; i++) {
      s = reducer(s, { type: 'add', entry: entry(`e${i}`, i) });
    }
    expect(s.undo).toHaveLength(UNDO_LIMIT);
  });

  it('allows logging past the goal', () => {
    let s = fresh();
    for (let i = 0; i < 12; i++) s = reducer(s, { type: 'add', entry: entry(`e${i}`, i) });
    expect(s.data.entries.reduce((sum, e) => sum + e.ml, 0)).toBe(3000);
  });
});

describe('setGoal', () => {
  it('records a change from today and leaves past days alone', () => {
    const s = reducer(fresh(), { type: 'setGoal', goalMl: 2500, today: '2026-01-10' });
    expect(s.data.goals).toEqual([
      { from: '1970-01-01', goalMl: 2000 },
      { from: '2026-01-10', goalMl: 2500 },
    ]);
  });

  it('replaces a change made earlier the same day', () => {
    let s = reducer(fresh(), { type: 'setGoal', goalMl: 2500, today: '2026-01-10' });
    s = reducer(s, { type: 'setGoal', goalMl: 3000, today: '2026-01-10' });
    expect(s.data.goals).toHaveLength(2);
    expect(s.data.goals[1]).toEqual({ from: '2026-01-10', goalMl: 3000 });
  });

  it('clamps to the allowed range and skips no-op changes', () => {
    const s = fresh();
    expect(reducer(s, { type: 'setGoal', goalMl: 2000, today: '2026-01-10' })).toBe(s);
    const high = reducer(s, { type: 'setGoal', goalMl: 99999, today: '2026-01-10' });
    expect(high.data.goals[1]?.goalMl).toBe(6000);
  });
});

describe('reset', () => {
  it('clears entries and undo but keeps settings and the current goal', () => {
    let s = reducer(fresh(), { type: 'updateSettings', patch: { unit: 'oz' } });
    s = reducer(s, { type: 'setGoal', goalMl: 3000, today: '2026-01-10' });
    s = reducer(s, { type: 'add', entry: entry('a', 1) });
    s = reducer(s, { type: 'reset', today: '2026-01-11' });
    expect(s.data.entries).toEqual([]);
    expect(s.undo).toEqual([]);
    expect(s.data.settings.unit).toBe('oz');
    expect(s.data.goals).toEqual([{ from: '1970-01-01', goalMl: 3000 }]);
  });
});

describe('helpers', () => {
  it('insertSorted keeps ts order', () => {
    const list = [entry('a', 1), entry('c', 3)];
    expect(insertSorted(list, entry('b', 2)).map((e) => e.id)).toEqual(['a', 'b', 'c']);
  });

  it('pruneEntries keeps only the last N days', () => {
    const list = [
      entry('old', atLocalHour('2026-01-01', 12)),
      entry('new', atLocalHour('2026-01-10', 12)),
    ];
    expect(pruneEntries(list, '2026-01-10', 5).map((e) => e.id)).toEqual(['new']);
  });
});
