export type Unit = 'ml' | 'oz';

/** One US fluid ounce in millilitres. */
export const ML_PER_OZ = 29.5735;

export const CUP_MIN_ML = 10;
export const CUP_MAX_ML = 2000;
export const GOAL_MIN_ML = 500;
export const GOAL_MAX_ML = 6000;

export const mlToOz = (ml: number) => ml / ML_PER_OZ;
export const ozToMl = (oz: number) => oz * ML_PER_OZ;

/** Thousands separators without Intl, so output is identical on Hermes, web and Jest. */
export function groupThousands(value: number): string {
  const [int = '0', frac] = String(value).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return frac ? `${grouped}.${frac}` : grouped;
}

/** The number shown to the user: whole ml, or oz with one decimal below 10. */
export function toDisplayNumber(ml: number, unit: Unit): number {
  if (unit === 'ml') return Math.round(ml);
  const oz = mlToOz(ml);
  return oz < 10 ? Math.round(oz * 10) / 10 : Math.round(oz);
}

export function formatVolume(ml: number, unit: Unit, withUnit = true): string {
  const text = groupThousands(toDisplayNumber(ml, unit));
  return withUnit ? `${text} ${unit}` : text;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Reads a cup size typed in the current unit. Returns whole millilitres, or null
 * when the text is not a number or falls outside the allowed cup range.
 */
export function parseCupInput(text: string, unit: Unit): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  const ml = Math.round(unit === 'ml' ? value : ozToMl(value));
  return ml >= CUP_MIN_ML && ml <= CUP_MAX_ML ? ml : null;
}

/** Goal stepper increment: 250 ml, or 8 oz rounded to whole ml. */
export function goalStepMl(unit: Unit): number {
  return unit === 'ml' ? 250 : Math.round(ozToMl(8));
}

export function unitLabel(unit: Unit): string {
  return unit === 'ml' ? 'millilitres' : 'ounces';
}

/** Short labels for chart bars: "750", "1.8L" or "61" (oz). */
export function formatCompact(ml: number, unit: Unit): string {
  if (unit === 'oz') return String(Math.round(mlToOz(ml)));
  if (ml < 1000) return String(Math.round(ml));
  return `${(Math.round(ml / 100) / 10).toString()}L`;
}
