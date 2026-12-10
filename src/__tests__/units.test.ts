import {
  formatCompact,
  formatVolume,
  goalStepMl,
  groupThousands,
  parseCupInput,
  toDisplayNumber,
} from '../lib/units';

describe('formatVolume', () => {
  it('formats ml with thousands separators', () => {
    expect(formatVolume(1750, 'ml')).toBe('1,750 ml');
    expect(formatVolume(12345, 'ml', false)).toBe('12,345');
  });

  it('shows oz with one decimal below 10 and whole above', () => {
    expect(formatVolume(150, 'oz')).toBe('5.1 oz');
    expect(formatVolume(250, 'oz')).toBe('8.5 oz');
    expect(formatVolume(500, 'oz')).toBe('17 oz');
    expect(formatVolume(2000, 'oz')).toBe('68 oz');
  });
});

describe('groupThousands', () => {
  it('keeps decimals intact', () => {
    expect(groupThousands(1234.5)).toBe('1,234.5');
    expect(groupThousands(999)).toBe('999');
  });
});

describe('toDisplayNumber', () => {
  it('rounds ml to whole numbers', () => {
    expect(toDisplayNumber(249.6, 'ml')).toBe(250);
  });
});

describe('parseCupInput', () => {
  it('accepts valid ml and oz input', () => {
    expect(parseCupInput('330', 'ml')).toBe(330);
    expect(parseCupInput(' 8 ', 'oz')).toBe(237);
    expect(parseCupInput('8,5', 'oz')).toBe(251);
  });

  it('rejects junk and out-of-range values', () => {
    expect(parseCupInput('', 'ml')).toBeNull();
    expect(parseCupInput('abc', 'ml')).toBeNull();
    expect(parseCupInput('0', 'ml')).toBeNull();
    expect(parseCupInput('5000', 'ml')).toBeNull();
    expect(parseCupInput('-5', 'ml')).toBeNull();
  });
});

describe('goalStepMl', () => {
  it('steps 250 ml or 8 oz', () => {
    expect(goalStepMl('ml')).toBe(250);
    expect(goalStepMl('oz')).toBe(237);
  });
});

describe('formatCompact', () => {
  it('uses litres above 1,000 ml and whole oz', () => {
    expect(formatCompact(750, 'ml')).toBe('750');
    expect(formatCompact(1750, 'ml')).toBe('1.8L');
    expect(formatCompact(2000, 'ml')).toBe('2L');
    expect(formatCompact(1800, 'oz')).toBe('61');
  });
});
