import { bottleGeometry } from '../components/bottle/geometry';
import {
  CLOSE_SIZE,
  cupsPerRow,
  fitsColumns,
  focusLanding,
  isLandscape,
  landscapeContentWidth,
  leadPaneWidth,
  railSpace,
  railWidth,
  toScreenFrame,
  type Rect,
} from '../lib/layout';

describe('isLandscape', () => {
  it('is true for a phone or tablet on its side', () => {
    expect(isLandscape(844, 390)).toBe(true);
    expect(isLandscape(667, 375)).toBe(true);
    expect(isLandscape(1180, 820)).toBe(true);
  });

  it('is false upright, square, or too narrow for two panes', () => {
    expect(isLandscape(390, 844)).toBe(false);
    expect(isLandscape(700, 700)).toBe(false);
    expect(isLandscape(560, 400)).toBe(false);
  });
});

describe('rail', () => {
  it('shows labels on a regular phone on its side and icons alone on a narrow one', () => {
    expect(railWidth(844)).toBe(80);
    expect(railWidth(1180)).toBe(80);
    expect(railWidth(667)).toBe(56);
    expect(railWidth(640)).toBe(56);
    expect(railSpace(844)).toBe(8 + 80 + 16);
  });
});

describe('panes and columns', () => {
  const none = { top: 0, right: 0, bottom: 0, left: 0 };
  const iPhone = { top: 0, right: 47, bottom: 21, left: 47 };
  const content = (w: number, insets = none) => landscapeContentWidth(w, insets);

  it('measures the content between the rail and the right edge', () => {
    expect(content(844)).toBe(844 - 104 - 20);
    expect(content(844, iPhone)).toBe(844 - 94 - 104 - 20);
    expect(content(640)).toBe(640 - 80 - 20);
  });

  it('splits into two panes when the main pane keeps its minimum', () => {
    expect(leadPaneWidth(content(844), 280)).toBe(317);
    expect(leadPaneWidth(content(844, iPhone), 280)).toBe(300);
    expect(leadPaneWidth(content(1180), 280)).toBe(420);
    // A narrow phone: History stays one column, Today (220 pt) still splits.
    expect(leadPaneWidth(content(640), 280)).toBeNull();
    expect(leadPaneWidth(content(667), 280)).toBeNull();
    expect(leadPaneWidth(content(640), 220)).toBe(300);
  });

  it('fits two settings columns only when each gets 320 pt', () => {
    expect(fitsColumns(content(844), 320)).toBe(true);
    expect(fitsColumns(content(932, { top: 0, right: 59, bottom: 21, left: 59 }), 320)).toBe(true);
    expect(fitsColumns(content(844, iPhone), 320)).toBe(false);
    expect(fitsColumns(content(667), 320)).toBe(false);
  });
});

describe('cupsPerRow', () => {
  const rows = (count: number, width: number) => cupsPerRow(count, width, 64, 12);

  it('matches the portrait rule: up to four in a row, five or six split evenly', () => {
    for (const width of [0, 320, 350]) {
      expect([1, 2, 3, 4, 5, 6].map((n) => rows(n, width))).toEqual([1, 2, 3, 4, 3, 3]);
    }
  });

  it('evens out the rows when four cannot share one', () => {
    expect(rows(4, 227)).toBe(2);
    expect(rows(3, 227)).toBe(3);
    expect(rows(5, 227)).toBe(3);
    expect(rows(6, 150)).toBe(2);
  });
});

describe('toScreenFrame', () => {
  // Held upright, gravity points down the screen (y negative, the phones' convention).
  const upright = { x: 0.5, y: -9.8 };

  it('leaves portrait readings alone', () => {
    expect(toScreenFrame(upright, 0)).toEqual(upright);
  });

  it('turns readings with the screen, so gravity still points down it in landscape', () => {
    // Top to the left (90): the device's x axis now points up the screen.
    expect(toScreenFrame({ x: -9.8, y: 0.5 }, 90)).toEqual({ x: -0.5, y: -9.8 });
    // Top to the right (270, which some browsers report as −90).
    expect(toScreenFrame({ x: 9.8, y: 0.5 }, 270)).toEqual({ x: 0.5, y: -9.8 });
    expect(toScreenFrame({ x: 9.8, y: 0.5 }, -90)).toEqual({ x: 0.5, y: -9.8 });
    // Upside down.
    expect(toScreenFrame({ x: -0.5, y: 9.8 }, 180)).toEqual(upright);
  });

  it('keeps the length of the vector', () => {
    const v = { x: 3, y: -4 };
    for (const angle of [0, 90, 180, 270]) {
      const r = toScreenFrame(v, angle);
      expect(Math.hypot(r.x, r.y)).toBeCloseTo(5, 9);
    }
  });
});

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

/** v3's landing(), before landscape: portrait must not move. */
function v3Landing(w: number, h: number, insets: typeof NO_INSETS): Rect {
  const aspect = bottleGeometry(200).H / 200;
  const top = insets.top + 24;
  const bottom = insets.bottom + 20 + 64 + 24;
  const room = Math.max(120, h - top - bottom);
  const width = Math.floor(Math.min(400, w - 32 * 2, room / aspect));
  const height = bottleGeometry(width).H;
  return { x: (w - width) / 2, y: top + (room - height) / 2, w: width, h: height };
}

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('focusLanding', () => {
  it('lands where v3 did in portrait, with the close button centred at the bottom', () => {
    const insets = { top: 47, right: 0, bottom: 34, left: 0 };
    for (const [w, h] of [
      [390, 844],
      [360, 740],
      [820, 1180],
    ] as const) {
      const { bottle, close } = focusLanding(w, h, insets, false);
      expect(bottle).toEqual(v3Landing(w, h, insets));
      expect(close.x + close.w / 2).toBeCloseTo(w / 2, 6);
      expect(close.y + close.h).toBe(h - insets.bottom - 20);
    }
  });

  it('in landscape, fits the bottle in the safe height and clear of the close button', () => {
    const notched = { top: 0, right: 47, bottom: 21, left: 47 };
    for (const [w, h, insets] of [
      [844, 390, notched],
      [844, 340, NO_INSETS],
      [667, 375, NO_INSETS],
      [1180, 820, { top: 24, right: 0, bottom: 20, left: 0 }],
    ] as const) {
      const { bottle, close } = focusLanding(w, h, insets, true);
      expect(bottle.y).toBeGreaterThanOrEqual(insets.top);
      expect(bottle.y + bottle.h).toBeLessThanOrEqual(h - insets.bottom);
      expect(bottle.x + bottle.w / 2).toBeCloseTo(w / 2, 6);
      expect(overlaps(bottle, close)).toBe(false);
      // The button sits at the right edge, inside the safe area, vertically centred in it.
      expect(close.x + close.w).toBeLessThanOrEqual(w - insets.right);
      expect(close.w).toBe(CLOSE_SIZE);
      expect(close.y + close.h / 2).toBeCloseTo((insets.top + h - insets.bottom) / 2, 6);
      // A phone on its side still gets a good-sized bottle; a tablet stops at 400.
      expect(bottle.w).toBeGreaterThanOrEqual(150);
      expect(bottle.w).toBeLessThanOrEqual(400);
    }
  });
});
