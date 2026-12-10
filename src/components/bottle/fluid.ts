/**
 * Water that behaves like water, for the full-screen bottle (`FluidBottle`).
 *
 * Two parts, both pure and run on the UI thread:
 *
 * - **Where the surface is.** Gravity can point anywhere, even up out of the neck. The
 *   surface is the line across gravity that leaves exactly the water's volume (an area
 *   here) on the deep side of the glass's inside shape: found by bisection.
 * - **What the surface does.** A height field: a row of columns along that line, each a
 *   small spring tied to its neighbours. Pokes from a finger, a tilt or a shake travel
 *   along it as waves and bounce off the glass at both ends. Its mean is held at zero,
 *   so waves never change the volume.
 *
 * Coordinates are bottle coordinates (y down). `d = (dx, dy)` is the unit gravity
 * direction and `u = (dy, -dx)` runs along the surface; a point is `s·u + t·d`.
 */
import { surfaceY, type BottleGeometry } from './geometry';

/** A polygon as flat `[x0, y0, x1, y1, …]` pairs. */
export type Poly = number[];

const ARC_STEPS = 8;

function pushArc(out: Poly, cx: number, cy: number, r: number, from: number, to: number) {
  for (let i = 0; i <= ARC_STEPS; i++) {
    const a = ((from + ((to - from) * i) / ARC_STEPS) * Math.PI) / 180;
    out.push(cx + r * Math.cos(a), cy + r * Math.sin(a));
  }
}

/** The inside of the glass (neck + shoulders + body), the shape the clips trace. */
export function interiorPolygon(g: BottleGeometry): Poly {
  const { main: m, neck: n } = g;
  const right = m.x + m.w;
  const bottom = m.y + m.h;
  const p: Poly = [n.x, n.y, n.x, m.y];
  pushArc(p, m.x + m.rTop, m.y + m.rTop, m.rTop, -90, -180);
  pushArc(p, m.x + m.rBottom, bottom - m.rBottom, m.rBottom, 180, 90);
  pushArc(p, right - m.rBottom, bottom - m.rBottom, m.rBottom, 90, 0);
  pushArc(p, right - m.rTop, m.y + m.rTop, m.rTop, 0, -90);
  p.push(n.x + n.w, m.y, n.x + n.w, n.y);
  return p;
}

/** The same shape as an SVG path with true arcs, for clipping the water. */
export function interiorPath(g: BottleGeometry): string {
  const { main: m, neck: n } = g;
  const right = m.x + m.w;
  const bottom = m.y + m.h;
  const t = m.rTop;
  const b = m.rBottom;
  return [
    `M ${n.x} ${n.y}`,
    `L ${n.x} ${m.y}`,
    `L ${m.x + t} ${m.y}`,
    `A ${t} ${t} 0 0 0 ${m.x} ${m.y + t}`,
    `L ${m.x} ${bottom - b}`,
    `A ${b} ${b} 0 0 0 ${m.x + b} ${bottom}`,
    `L ${right - b} ${bottom}`,
    `A ${b} ${b} 0 0 0 ${right} ${bottom - b}`,
    `L ${right} ${m.y + t}`,
    `A ${t} ${t} 0 0 0 ${right - t} ${m.y}`,
    `L ${n.x + n.w} ${m.y}`,
    `L ${n.x + n.w} ${n.y}`,
    'Z',
  ].join(' ');
}

/**
 * Area of the polygon on the deep side of the line `p·d = c` (where `p·d ≥ c`).
 * One Sutherland–Hodgman pass against a half-plane, summed with the shoelace formula as
 * it goes, so nothing is allocated. Correct for the bottle's concave neck too.
 */
export function areaBelow(poly: Poly, dx: number, dy: number, c: number): number {
  'worklet';
  const n = poly.length / 2;
  let sum = 0;
  let count = 0;
  let fx = 0;
  let fy = 0;
  let lx = 0;
  let ly = 0;
  let px = poly[2 * n - 2]!;
  let py = poly[2 * n - 1]!;
  let pd = px * dx + py * dy - c;
  for (let i = 0; i < n; i++) {
    const cx = poly[2 * i]!;
    const cy = poly[2 * i + 1]!;
    const cd = cx * dx + cy * dy - c;
    if (pd >= 0 !== cd >= 0) {
      const k = pd / (pd - cd);
      const ix = px + (cx - px) * k;
      const iy = py + (cy - py) * k;
      if (count === 0) {
        fx = ix;
        fy = iy;
      } else {
        sum += lx * iy - ix * ly;
      }
      lx = ix;
      ly = iy;
      count++;
    }
    if (cd >= 0) {
      if (count === 0) {
        fx = cx;
        fy = cy;
      } else {
        sum += lx * cy - cx * ly;
      }
      lx = cx;
      ly = cy;
      count++;
    }
    px = cx;
    py = cy;
    pd = cd;
  }
  if (count < 3) return 0;
  sum += lx * fy - fx * ly;
  return Math.abs(sum) / 2;
}

/** The polygon's extent along `d`: its highest (`lo`) and deepest (`hi`) point. */
export function spanAlong(poly: Poly, dx: number, dy: number): { lo: number; hi: number } {
  'worklet';
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < poly.length; i += 2) {
    const t = poly[i]! * dx + poly[i + 1]! * dy;
    if (t < lo) lo = t;
    if (t > hi) hi = t;
  }
  return { lo, hi };
}

/** The surface line `c` that leaves `area` of water on the deep side. */
export function solveSurface(poly: Poly, dx: number, dy: number, area: number): number {
  'worklet';
  const span = spanAlong(poly, dx, dy);
  let lo = span.lo;
  let hi = span.hi;
  if (area <= 0) return hi;
  if (area >= areaBelow(poly, dx, dy, lo)) return lo;
  // Deeper lines hold less water. 24 halvings of a few hundred points is well under a pixel.
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (areaBelow(poly, dx, dy, mid) > area) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Where the surface line meets the glass, as positions `s0 ≤ s1` along `u`. */
export function chord(poly: Poly, dx: number, dy: number, c: number): { s0: number; s1: number } {
  'worklet';
  const n = poly.length / 2;
  let s0 = Infinity;
  let s1 = -Infinity;
  let px = poly[2 * n - 2]!;
  let py = poly[2 * n - 1]!;
  let pd = px * dx + py * dy - c;
  for (let i = 0; i < n; i++) {
    const cx = poly[2 * i]!;
    const cy = poly[2 * i + 1]!;
    const cd = cx * dx + cy * dy - c;
    if (pd >= 0 !== cd >= 0) {
      const k = pd / (pd - cd);
      const ix = px + (cx - px) * k;
      const iy = py + (cy - py) * k;
      const s = ix * dy - iy * dx;
      if (s < s0) s0 = s;
      if (s > s1) s1 = s;
    }
    px = cx;
    py = cy;
    pd = cd;
  }
  if (s0 > s1) return { s0: 0, s1: 0 };
  return { s0, s1 };
}

/**
 * The water's area for a level: what lies under the card bottle's surface at that level,
 * so an upright full-screen bottle shows the water exactly where the card does.
 */
export function waterArea(g: BottleGeometry, poly: Poly, level: number): number {
  'worklet';
  return areaBelow(poly, 0, 1, surfaceY(g, level));
}

// ---------------------------------------------------------------------------------------
// Height field

export const COLUMNS = 40;

/**
 * Heights (px, up is positive) and their velocities; `a` is scratch space for a step.
 * `press` is a finger held in the water: the surface over it is pulled down into a
 * dimple `depth` px deep around column `at`, `radius` columns wide (depth 0: no finger).
 */
export interface Field {
  h: number[];
  v: number[];
  a: number[];
  press: { at: number; radius: number; depth: number };
}

export function createField(n = COLUMNS): Field {
  return {
    h: new Array(n).fill(0),
    v: new Array(n).fill(0),
    a: new Array(n).fill(0),
    press: { at: 0, radius: 1, depth: 0 },
  };
}

/** Seconds for a wave to cross the bottle, whatever its size. */
const CROSS = 0.6;
/** Pulls the whole surface gently back towards flat (1/s²). */
const RESTORE = 5;
/** Damping (1/s): a big slosh settles in a few seconds. */
const DAMP = 1.3;
/** Smooths the shortest waves, so the surface never turns jagged (1/s). */
const VISCOSITY = 18;
/** How hard a held finger pulls the surface into its dimple (1/s²). */
const PRESS = 2500;
/** Substep (s): well inside the stability limit of the stiffest wave plus the press. */
const SUBSTEP = 1 / 200;

/** Advance the waves by `dt` seconds. Heights are held within ±`limit` px. */
export function stepField(f: Field, dt: number, limit: number): void {
  'worklet';
  const { h, v, a, press } = f;
  const n = h.length;
  const k = (n / CROSS) * (n / CROSS);
  const steps = Math.max(1, Math.ceil(dt / SUBSTEP));
  const s = dt / steps;
  const pr = Math.max(press.radius, 0.5);
  for (let step = 0; step < steps; step++) {
    for (let i = 0; i < n; i++) {
      // Closed ends (a wall): the column past the end mirrors the last one.
      const l = i > 0 ? i - 1 : 0;
      const r = i < n - 1 ? i + 1 : n - 1;
      a[i] =
        k * (h[l]! + h[r]! - 2 * h[i]!) -
        RESTORE * h[i]! -
        DAMP * v[i]! +
        VISCOSITY * (v[l]! + v[r]! - 2 * v[i]!);
      if (press.depth > 0) {
        // Only ever pushes down: water flows around a finger, it is never pulled up by one.
        const x = i - press.at;
        const w = Math.exp((-x * x) / (2 * pr * pr));
        const target = -press.depth * w;
        if (h[i]! > target) a[i] = a[i]! + PRESS * (target - h[i]!) * w;
      }
    }
    let meanH = 0;
    let meanV = 0;
    for (let i = 0; i < n; i++) {
      v[i] = v[i]! + a[i]! * s;
      h[i] = h[i]! + v[i]! * s;
      meanH += h[i]!;
      meanV += v[i]!;
    }
    meanH /= n;
    meanV /= n;
    for (let i = 0; i < n; i++) {
      // Water only moves around: what rises somewhere sinks elsewhere.
      h[i] = h[i]! - meanH;
      v[i] = v[i]! - meanV;
      if (h[i]! > limit) {
        h[i] = limit;
        if (v[i]! > 0) v[i] = 0;
      } else if (h[i]! < -limit) {
        h[i] = -limit;
        if (v[i]! < 0) v[i] = 0;
      }
    }
  }
}

/**
 * A finger in the water at column `at` (fractional), `radius` columns wide. `push` (px/s,
 * positive = deeper) dents the surface under it; `sweep` (px/s along `u`) raises a bow
 * wave ahead of it and leaves a trough behind.
 */
export function pokeField(f: Field, at: number, radius: number, push: number, sweep: number) {
  'worklet';
  const { v } = f;
  const r = Math.max(radius, 0.5);
  const reach = r * 3;
  for (let i = 0; i < v.length; i++) {
    const x = i - at;
    if (x > reach || x < -reach) continue;
    const w = Math.exp((-x * x) / (2 * r * r));
    v[i] = v[i]! - push * w + sweep * (x / r) * w;
  }
}

/**
 * Rock the whole surface: `dv` (px/s) raises the start (`s0`) end and lowers the other,
 * in the shape of the first slosh mode.
 */
export function sloshField(f: Field, dv: number) {
  'worklet';
  const { v } = f;
  const n = v.length;
  for (let i = 0; i < n; i++) v[i] = v[i]! + dv * Math.cos((Math.PI * (i + 0.5)) / n);
}

/** Total wave energy (per unit mass), for tests. */
export function fieldEnergy(f: Field): number {
  const { h, v } = f;
  const n = h.length;
  const k = (n / CROSS) * (n / CROSS);
  let e = 0;
  for (let i = 0; i < n; i++) {
    e += 0.5 * v[i]! * v[i]! + 0.5 * RESTORE * h[i]! * h[i]!;
    if (i < n - 1) e += 0.5 * k * (h[i + 1]! - h[i]!) * (h[i + 1]! - h[i]!);
  }
  return e;
}

// ---------------------------------------------------------------------------------------
// Drawing

export interface Surface {
  /** Gravity direction and the surface line `p·d = c`. */
  dx: number;
  dy: number;
  c: number;
  /** The wetted chord along `u`. */
  s0: number;
  s1: number;
}

export interface Ripple {
  /** Multiplies the field's heights. */
  scale: number;
  /** Idle travelling wave: height (px), wavelength (px) and phase (radians). */
  amp: number;
  lambda: number;
  phase: number;
  /** Moves the whole line up (px) against gravity. */
  rise: number;
  /** Field heights are drawn rounded off towards this (px), so a big wave never shows a flat top. */
  limit: number;
}

const fmt = (n: number) => {
  'worklet';
  return Math.round(n * 10) / 10;
};

/**
 * The surface as an SVG path: the field across the chord plus the idle wave, smoothed
 * through midpoints, carried flat `reach` px past both walls. `closed` adds the water
 * below it (another `reach` deep) for a fill; otherwise it is the line alone.
 */
export function surfacePath(
  f: Field,
  surf: Surface,
  ripple: Ripple,
  reach: number,
  closed: boolean,
): string {
  'worklet';
  const { h } = f;
  const n = h.length;
  const { dx, dy, c, s0, s1 } = surf;
  const step = (s1 - s0) / n;
  const k = (2 * Math.PI) / ripple.lambda;
  // Points -1 and n are the flat run-outs past the walls.
  let d = '';
  let prevX = 0;
  let prevY = 0;
  for (let i = -1; i <= n; i++) {
    const s = i < 0 ? s0 - reach : i >= n ? s1 + reach : s0 + (i + 0.5) * step;
    const col = ripple.scale * h[i < 0 ? 0 : i >= n ? n - 1 : i]!;
    const e =
      ripple.limit * Math.tanh(col / ripple.limit) +
      ripple.amp * Math.sin(k * s + ripple.phase) +
      ripple.rise;
    const t = c - e;
    const x = s * dy + t * dx;
    const y = -s * dx + t * dy;
    if (i === -1) {
      d = `M ${fmt(x)} ${fmt(y)}`;
    } else if (i === 0) {
      d += ` L ${fmt((prevX + x) / 2)} ${fmt((prevY + y) / 2)}`;
    } else {
      d += ` Q ${fmt(prevX)} ${fmt(prevY)} ${fmt((prevX + x) / 2)} ${fmt((prevY + y) / 2)}`;
    }
    if (i === n) d += ` L ${fmt(x)} ${fmt(y)}`;
    prevX = x;
    prevY = y;
  }
  if (!closed) return d;
  const deep = c + reach;
  const ex = (s1 + reach) * dy + deep * dx;
  const ey = -(s1 + reach) * dx + deep * dy;
  const bx = (s0 - reach) * dy + deep * dx;
  const by = -(s0 - reach) * dx + deep * dy;
  return `${d} L ${fmt(ex)} ${fmt(ey)} L ${fmt(bx)} ${fmt(by)} Z`;
}
