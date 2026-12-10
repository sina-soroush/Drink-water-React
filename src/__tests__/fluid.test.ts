import {
  areaBelow,
  chord,
  COLUMNS,
  createField,
  fieldEnergy,
  interiorPolygon,
  pokeField,
  sloshField,
  solveSurface,
  spanAlong,
  stepField,
  surfacePath,
  waterArea,
} from '../components/bottle/fluid';
import { bottleGeometry, surfaceY } from '../components/bottle/geometry';

const g = bottleGeometry(300);
const poly = interiorPolygon(g);
/** Gravity pointing `deg` clockwise from straight down, as FluidBottle computes it. */
const down = (deg: number) => {
  const a = (deg * Math.PI) / 180;
  return { dx: -Math.sin(a), dy: Math.cos(a) };
};
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

describe('interior polygon', () => {
  it('spans the glass from the cap to the floor', () => {
    const { lo, hi } = spanAlong(poly, 0, 1);
    expect(lo).toBeCloseTo(g.capH, 6);
    expect(hi).toBeCloseTo(g.main.y + g.main.h, 6);
  });

  it('matches the analytic areas of the body and shoulders', () => {
    // The floor's rounded corners are cut out of areaBody's rectangle, so allow a little.
    const body = areaBelow(poly, 0, 1, g.bodyTop);
    const floorBand = g.main.w * (g.yEmpty - (g.main.y + g.main.h));
    expect(body).toBeGreaterThan((g.areaBody - floorBand) * 0.97);
    expect(body).toBeLessThan(g.areaBody - floorBand);
  });
});

describe('solveSurface', () => {
  it('puts an upright surface where the card bottle puts it', () => {
    for (const level of [0.1, 0.5, 0.9, 1]) {
      const area = waterArea(g, poly, level);
      expect(Math.abs(solveSurface(poly, 0, 1, area) - surfaceY(g, level))).toBeLessThan(0.5);
    }
  });

  it('keeps the volume at any angle', () => {
    const area = waterArea(g, poly, 0.6);
    for (const deg of [30, 90, 135, 180, -60]) {
      const { dx, dy } = down(deg);
      const c = solveSurface(poly, dx, dy, area);
      expect(Math.abs(areaBelow(poly, dx, dy, c) - area) / area).toBeLessThan(0.001);
    }
  });

  it('fills the neck when a full bottle is upside down', () => {
    const { dx, dy } = down(180);
    const c = solveSurface(poly, dx, dy, waterArea(g, poly, 1));
    // Every point of the neck is on the deep side of the surface.
    const neck = [g.neck.x, g.neck.y, g.neck.x + g.neck.w, g.main.y];
    for (let i = 0; i < neck.length; i += 2) {
      expect(neck[i]! * dx + neck[i + 1]! * dy).toBeGreaterThan(c);
    }
  });

  it('has no water at level 0, and fills the glass at most', () => {
    expect(waterArea(g, poly, 0)).toBe(0);
    const { dx, dy } = down(45);
    expect(solveSurface(poly, dx, dy, 0)).toBe(spanAlong(poly, dx, dy).hi);
    expect(solveSurface(poly, dx, dy, 1e9)).toBe(spanAlong(poly, dx, dy).lo);
  });
});

describe('chord', () => {
  it('spans the body wall to wall when upright', () => {
    const c = surfaceY(g, 0.4);
    const { s0, s1 } = chord(poly, 0, 1, c);
    expect(s1 - s0).toBeCloseTo(g.main.w, 3);
  });

  it('is longer on its side, across the bottle’s height', () => {
    const { dx, dy } = down(90);
    const c = solveSurface(poly, dx, dy, waterArea(g, poly, 0.5));
    const { s0, s1 } = chord(poly, dx, dy, c);
    expect(s1 - s0).toBeGreaterThan(g.main.h * 0.9);
  });
});

describe('height field', () => {
  const run = (f: ReturnType<typeof createField>, seconds: number, dt = 1 / 60) => {
    for (let t = 0; t < seconds; t += dt) stepField(f, dt, 100);
  };

  it('stays flat at rest', () => {
    const f = createField();
    run(f, 1);
    expect(f.h.every((h) => h === 0)).toBe(true);
  });

  it('dents under a finger pushing down, then spreads to the sides', () => {
    const f = createField();
    const at = COLUMNS / 2;
    pokeField(f, at, 2, 300, 0);
    stepField(f, 1 / 60, 100);
    expect(f.h[at]).toBeLessThan(-1);
    // Away from the finger the water rises (the volume stays the same).
    expect(f.h[0]).toBeGreaterThanOrEqual(0);
    run(f, 0.2);
    expect(Math.abs(f.h[at - 8]!)).toBeGreaterThan(0.1);
  });

  it('raises a bow wave ahead of a finger sweeping right', () => {
    const f = createField();
    const at = COLUMNS / 2;
    pokeField(f, at, 2, 0, 300);
    stepField(f, 1 / 60, 100);
    expect(f.h[at + 2]).toBeGreaterThan(0);
    expect(f.h[at - 2]).toBeLessThan(0);
  });

  it('holds a dimple under a finger resting in the water, and lets go after', () => {
    const f = createField();
    const at = COLUMNS / 2;
    f.press = { at, radius: 3, depth: 10 };
    run(f, 1);
    expect(f.h[at]!).toBeLessThan(-5);
    expect(f.h[at]!).toBeGreaterThan(-20);
    f.press.depth = 0;
    run(f, 4);
    expect(Math.abs(f.h[at]!)).toBeLessThan(1);
  });

  it('never changes the volume', () => {
    const f = createField();
    pokeField(f, 7, 3, 500, 200);
    sloshField(f, 80);
    for (let i = 0; i < 120; i++) {
      stepField(f, 1 / 60, 100);
      expect(Math.abs(mean(f.h))).toBeLessThan(1e-9);
    }
  });

  it('settles within a few seconds', () => {
    const f = createField();
    sloshField(f, 150);
    pokeField(f, 12, 2, 400, -300);
    stepField(f, 1 / 60, 100);
    const start = fieldEnergy(f);
    run(f, 5);
    expect(fieldEnergy(f)).toBeLessThan(start * 0.05);
  });

  it('stays stable and finite with slow frames and big pokes', () => {
    const f = createField();
    for (let i = 0; i < 300; i++) {
      if (i % 10 === 0) pokeField(f, (i * 7) % COLUMNS, 2, 2000, -1500);
      stepField(f, 1 / 30, 60);
    }
    expect(f.h.every((h) => Number.isFinite(h) && Math.abs(h) <= 60)).toBe(true);
    expect(f.v.every(Number.isFinite)).toBe(true);
  });

  it('rocks the start end up with a positive slosh', () => {
    const f = createField();
    sloshField(f, 100);
    stepField(f, 1 / 60, 100);
    expect(f.h[0]).toBeGreaterThan(0);
    expect(f.h[COLUMNS - 1]).toBeLessThan(0);
  });
});

describe('surfacePath', () => {
  const f = createField();
  pokeField(f, 10, 2, 200, 100);
  stepField(f, 1 / 60, 100);
  const { dx, dy } = down(20);
  const c = solveSurface(poly, dx, dy, waterArea(g, poly, 0.5));
  const surf = { dx, dy, c, ...chord(poly, dx, dy, c) };
  const ripple = { scale: 1, amp: g.amp, lambda: g.lambda, phase: 0.3, rise: 0, limit: 60 };

  it('draws a closed fill and an open line', () => {
    const fill = surfacePath(f, surf, ripple, 50, true);
    const line = surfacePath(f, surf, ripple, 50, false);
    expect(fill.startsWith('M ')).toBe(true);
    expect(fill.endsWith('Z')).toBe(true);
    expect(line.endsWith('Z')).toBe(false);
    // Start, one segment per column plus the run-out, the end, and two corners.
    expect((fill.match(/[MLQ]/g) ?? []).length).toBe(1 + (COLUMNS + 1) + 1 + 2);
  });

  it('contains only finite numbers', () => {
    const nums = surfacePath(f, surf, ripple, 50, true).match(/-?\d+(\.\d+)?|NaN|Infinity/g) ?? [];
    expect(nums.length).toBeGreaterThan(COLUMNS * 2);
    expect(nums.every((s) => Number.isFinite(Number(s)))).toBe(true);
  });

  it('sits on the surface line when the field is flat and still', () => {
    const flat = surfacePath(createField(), surf, { ...ripple, amp: 0 }, 0, false);
    const xs = (flat.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    for (let i = 0; i < xs.length; i += 2) {
      expect(Math.abs(xs[i]! * dx + xs[i + 1]! * dy - c)).toBeLessThan(0.2);
    }
  });
});
