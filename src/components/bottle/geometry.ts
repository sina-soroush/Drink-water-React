/**
 * Bottle layout, all derived from the width so the bottle scales as one piece.
 *
 *   cap ─────  ▬▬▬
 *   neck ────  │ │        ← water reaches mid-neck at 100 %
 *   shoulder   ╭   ╮      ← quarter circles, so a View's corner radius can clip them
 *   body ───  │     │
 *             ╰─────╯
 *
 * The water is clipped by two Views that together trace the inside of the glass:
 * `main` (shoulders + body: one rounded rect) and `neck` (a narrow rect).
 * All y values are in bottle coordinates (0 = top of the cap).
 */
export interface ClipRect {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Top corner radius (the shoulders) and bottom corner radius. */
  rTop: number;
  rBottom: number;
}

export interface BottleGeometry {
  W: number;
  H: number;
  capW: number;
  capH: number;
  neckW: number;
  neckH: number;
  /** Outline x of the neck walls. */
  neckLeft: number;
  neckRight: number;
  neckBottom: number;
  /** Shoulder radius at the outline; the shoulder ends (and the straight body starts) at bodyTop. */
  shoulderR: number;
  bodyTop: number;
  bodyR: number;
  /** Glass wall thickness between the outline and the water. */
  wall: number;
  main: ClipRect;
  neck: ClipRect;
  /** Wave amplitude and wavelength. */
  amp: number;
  lambda: number;
  /** The oversized water view; its centre sits on the surface so tilt pivots there. */
  waterW: number;
  waterH: number;
  /** Surface y for an empty bottle (crests hidden below the floor) and a full one (mid-neck). */
  yEmpty: number;
  yFull: number;
  /** Cross-section areas of the three bands, bottom to top, for a volume-true level. */
  areaBody: number;
  areaShoulder: number;
  areaNeck: number;
}

/** Half the outline stroke: the outline is drawn this far inside the view's edge. */
const STROKE_INSET = 1.5;

export function bottleGeometry(W: number): BottleGeometry {
  const s = STROKE_INSET;
  const wall = 3;
  const d = wall - s; // outline → water inset
  const capW = W * 0.4;
  const capH = W * 0.13;
  const neckW = W * 0.46;
  const neckH = W * 0.1;
  const neckLeft = (W - neckW) / 2;
  const neckRight = neckLeft + neckW;
  const neckBottom = capH + neckH;
  const shoulderR = neckLeft - s;
  const bodyTop = neckBottom + shoulderR;
  const bodyH = W * 1.22;
  const H = bodyTop + bodyH;
  const bodyR = W * 0.2;
  const amp = Math.max(3, W * 0.03);

  const mainTop = neckBottom + d;
  const main: ClipRect = {
    x: wall,
    y: mainTop,
    w: W - wall * 2,
    h: H - wall - mainTop,
    rTop: shoulderR - d,
    rBottom: bodyR - wall,
  };
  const neck: ClipRect = {
    x: neckLeft + d,
    y: capH,
    // One pixel of overlap with `main`, so the seam never shows a gap.
    w: neckW - d * 2,
    h: mainTop - capH + 1,
    rTop: 0,
    rBottom: 0,
  };

  const floor = H - wall;
  const yEmpty = floor + amp + 1;
  const yFull = capH + neckH * 0.5;
  const innerR = main.rTop;
  return {
    W,
    H,
    capW,
    capH,
    neckW,
    neckH,
    neckLeft,
    neckRight,
    neckBottom,
    shoulderR,
    bodyTop,
    bodyR,
    wall,
    main,
    neck,
    amp,
    lambda: main.w * 0.9,
    waterW: W * 2.6,
    waterH: H * 2.6,
    yEmpty,
    yFull,
    areaBody: main.w * (yEmpty - bodyTop),
    // Flat middle plus two quarter discs.
    areaShoulder: neckW * innerR + (Math.PI * innerR * innerR) / 2,
    areaNeck: neck.w * (mainTop - yFull),
  };
}

/**
 * Surface y (bottle coordinates) for a level in [0, 1]. Level is volume, not height:
 * the narrow shoulders and neck fill faster, as in a real bottle, and 1 is brim-full.
 */
export function surfaceY(g: BottleGeometry, level: number): number {
  'worklet';
  const l = Math.min(Math.max(level, 0), 1);
  let a = l * (g.areaBody + g.areaShoulder + g.areaNeck);
  if (a <= g.areaBody) return g.yEmpty - a / g.main.w;
  a -= g.areaBody;
  if (a <= g.areaShoulder) return g.bodyTop - (a / g.areaShoulder) * g.main.rTop;
  a -= g.areaShoulder;
  const neckTop = g.main.y;
  return neckTop - (g.areaNeck > 0 ? a / g.areaNeck : 1) * (neckTop - g.yFull);
}

/** Outline of the glass (open at the top, under the cap). */
export function outlinePath(g: BottleGeometry, closed = false): string {
  const s = STROKE_INSET;
  const { neckLeft: nl, neckRight: nr, neckBottom: nb, shoulderR: R } = g;
  const r = g.bodyR - s;
  const d = [
    `M ${nl} ${g.capH - 2}`,
    `L ${nl} ${nb}`,
    `A ${R} ${R} 0 0 0 ${s} ${nb + R}`,
    `L ${s} ${g.H - g.bodyR}`,
    `A ${r} ${r} 0 0 0 ${g.bodyR} ${g.H - s}`,
    `L ${g.W - g.bodyR} ${g.H - s}`,
    `A ${r} ${r} 0 0 0 ${g.W - s} ${g.H - g.bodyR}`,
    `L ${g.W - s} ${nb + R}`,
    `A ${R} ${R} 0 0 0 ${nr} ${nb}`,
    `L ${nr} ${g.capH - 2}`,
  ];
  return closed ? `${d.join(' ')} Z` : d.join(' ');
}

/** A highlight arc hugging the inside of the left shoulder. */
export function shoulderShinePath(g: BottleGeometry): string {
  const r = g.shoulderR - 6;
  const cx = g.neckLeft;
  const cy = g.neckBottom + g.shoulderR;
  const at = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${cx + r * Math.cos(a)} ${cy + r * Math.sin(a)}`;
  };
  return `M ${at(-110)} A ${r} ${r} 0 0 0 ${at(-155)}`;
}

/**
 * A periodic wave strip: surface line at y = amp, crests at 0, troughs at 2·amp,
 * filled down to `height`. Width covers `width + lambda` so a translateX loop of
 * one wavelength is seamless.
 */
export function wavePath(width: number, height: number, amp: number, lambda: number): string {
  const half = lambda / 2;
  let d = `M 0 ${amp} Q ${half / 2} ${-amp} ${half} ${amp}`;
  for (let x = half; x < width + lambda; x += half) d += ` T ${x + half} ${amp}`;
  const end = Math.ceil((width + lambda) / half) * half;
  return `${d} L ${end} ${height} L 0 ${height} Z`;
}

/** Just the crest line of `wavePath`, for a glossy highlight stroke. */
export function crestPath(width: number, amp: number, lambda: number): string {
  const half = lambda / 2;
  let d = `M 0 ${amp} Q ${half / 2} ${-amp} ${half} ${amp}`;
  for (let x = half; x < width + lambda; x += half) d += ` T ${x + half} ${amp}`;
  return d;
}

/**
 * Height of the wave strip above its surface line at strip-x `x` (positive = up),
 * matching `wavePath`: a crest at λ/4, a trough at 3λ/4. Used to ride highlights on the wave.
 */
export function waveLift(x: number, amp: number, lambda: number): number {
  'worklet';
  return amp * Math.sin((2 * Math.PI * x) / lambda);
}
