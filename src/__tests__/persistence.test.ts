import AsyncStorage from '@react-native-async-storage/async-storage';

import { atLocalHour } from '../lib/date';
import {
  CORRUPT_KEY,
  LEGACY_KEYS,
  loadState,
  migrateLegacy,
  sanitizeState,
  STORAGE_KEY,
} from '../store/persistence';
import { createInitialState } from '../store/types';

const NOW = new Date(2026, 0, 10, 15, 0);

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('migrateLegacy', () => {
  it('returns null when no v2 data exists', () => {
    expect(migrateLegacy({}, NOW)).toBeNull();
  });

  it('converts glasses to ml, history rows to noon entries, and keeps the theme', () => {
    const state = migrateLegacy(
      {
        goal: '10',
        intake: '3.5',
        lastDate: '2026-01-10',
        history: JSON.stringify([
          { date: '2026-01-09', glasses: 8 },
          { date: '2026-01-08', glasses: 0 },
          { date: 'garbage', glasses: 4 },
        ]),
        theme: 'dark',
      },
      NOW,
    )!;
    expect(state.goals).toEqual([{ from: '1970-01-01', goalMl: 2500 }]);
    expect(state.settings.theme).toBe('dark');
    expect(state.entries.map((e) => e.ml)).toEqual([2000, 875]);
    expect(state.entries[0]!.ts).toBe(atLocalHour('2026-01-09', 12));
    expect(state.entries[1]!.ts).toBe(NOW.getTime());
  });

  it("puts a stale intake on its own day, not today's", () => {
    const state = migrateLegacy({ intake: '2', lastDate: '2026-01-07' }, NOW)!;
    expect(state.entries[0]!.ts).toBe(atLocalHour('2026-01-07', 12));
  });
});

describe('sanitizeState', () => {
  it('drops invalid rows and fills in defaults', () => {
    const state = sanitizeState({
      entries: [{ id: 'ok', ts: 2, ml: 250 }, { id: 'bad', ts: -1, ml: 250 }, 'junk'],
      goals: [{ from: 'nope', goalMl: 2000 }],
      settings: { cups: [0, 330, 99999], unit: 'oz', reminders: { intervalMin: 7 } },
    });
    expect(state.entries).toEqual([{ id: 'ok', ts: 2, ml: 250 }]);
    expect(state.goals).toEqual(createInitialState().goals);
    expect(state.settings.cups).toEqual([330]);
    expect(state.settings.unit).toBe('oz');
    expect(state.settings.reminders.intervalMin).toBe(120);
  });

  it('returns a fresh state for non-objects', () => {
    expect(sanitizeState(null)).toEqual(createInitialState());
  });
});

describe('loadState', () => {
  it('migrates v2 keys once and removes them', async () => {
    await AsyncStorage.multiSet([
      [LEGACY_KEYS.goal, '8'],
      [LEGACY_KEYS.intake, '2'],
      [LEGACY_KEYS.lastDate, '2026-01-10'],
    ]);
    const state = await loadState(NOW);
    expect(state.entries).toHaveLength(1);
    expect(await AsyncStorage.getItem(LEGACY_KEYS.goal)).toBeNull();
    expect(await AsyncStorage.getItem(STORAGE_KEY)).not.toBeNull();

    const again = await loadState(NOW);
    expect(again).toEqual(state);
  });

  it('keeps a corrupt payload aside and starts fresh', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, '{not json');
    const state = await loadState(NOW);
    expect(state).toEqual(createInitialState());
    expect(await AsyncStorage.getItem(CORRUPT_KEY)).toBe('{not json');
  });
});
