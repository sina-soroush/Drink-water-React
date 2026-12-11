import { bottleGeometry } from '../components/bottle/geometry';
import { space } from '../theme/tokens';

/**
 * Pure layout maths for landscape: the layout rule, the rotation of motion readings into
 * the screen's frame, and where the full-screen bottle lands.
 */

export type Rect = { x: number; y: number; w: number; h: number };
export type Insets = { top: number; right: number; bottom: number; left: number };
type Vec2 = { x: number; y: number };

/** Narrower than this, a wide area still gets the phone layout (a small window, not a phone on its side). */
const LANDSCAPE_MIN_WIDTH = 600;

/**
 * The app's own area (not the browser window: on desktop the app sits in a portrait
 * phone frame) is wider than tall and wide enough for the side rail and two panes.
 */
export function isLandscape(width: number, height: number): boolean {
  return width > height && width >= LANDSCAPE_MIN_WIDTH;
}

/** Padding inside the floating tab bar and the side rail, around their tabs. */
export const TAB_BAR_PAD = 6;
/** Narrower than this (an iPhone SE or a 360 pt Android phone on its side), the rail shows icons only. */
const COMPACT_RAIL_BELOW = 720;

/** Landscape: the rail shows each tab's icon over its label, or icons alone when space is short. */
export function isCompactRail(width: number): boolean {
  return width < COMPACT_RAIL_BELOW;
}

/** Landscape: the side rail's width: 68 pt tabs (44 pt with icons only) and their padding. */
export function railWidth(width: number): number {
  return (isCompactRail(width) ? 44 : 68) + TAB_BAR_PAD * 2;
}

/** Landscape: from the left safe edge to the content: the rail's margin, the rail, a gap. */
export function railSpace(width: number): number {
  return space.sm + railWidth(width) + space.lg;
}

/** Landscape: the width the screen's content gets, between the rail and the right edge. */
export function landscapeContentWidth(width: number, insets: Insets): number {
  return width - insets.left - insets.right - railSpace(width) - space.xl;
}

/** Landscape: the lead (left) pane takes this share of the content, within these bounds. */
const PANE_SHARE = 0.45;
const PANE_MIN = 300;
const PANE_MAX = 420;

/**
 * Landscape: the lead pane's width, or null when the other pane would get less than
 * `mainMin`: then the screen stays one column (beside the rail), as on a narrow phone.
 */
export function leadPaneWidth(content: number, mainMin: number): number | null {
  const room = content - space.lg;
  const pane = Math.round(Math.min(PANE_MAX, Math.max(PANE_MIN, room * PANE_SHARE)));
  return room - pane >= mainMin ? pane : null;
}

/** Landscape: two equal columns fit when each gets at least `min`. */
export function fitsColumns(content: number, min: number): boolean {
  return content >= min * 2 + space.lg;
}

/**
 * How many cup buttons share a row: as many as fit at `min` wide (at most four), then
 * evened out across the rows, so 4 cups that cannot share one row go 2 + 2, not 3 + 1,
 * and 5 go 3 + 2. Before the row is measured (`rowWidth` 0) it assumes four fit.
 */
export function cupsPerRow(count: number, rowWidth: number, min: number, gap: number): number {
  const fit = rowWidth > 0 ? Math.max(1, Math.floor((rowWidth + gap) / (min + gap))) : 4;
  const rows = Math.ceil(count / Math.min(4, fit));
  return Math.ceil(count / rows);
}

/**
 * A motion reading in the device's own frame (x right, y up the screen in the natural
 * portrait orientation) turned into the frame of the screen as it is drawn now.
 * `angle` is the screen's orientation angle: 90 when the phone is turned with its top to
 * the left, 270 (or −90) with its top to the right. Screens turn in quarter turns only.
 */
export function toScreenFrame(v: Vec2, angle: number): Vec2 {
  const quarter = (((Math.round(angle / 90) % 4) + 4) % 4) as 0 | 1 | 2 | 3;
  switch (quarter) {
    case 1:
      return { x: -v.y, y: v.x };
    case 2:
      return { x: -v.x, y: -v.y };
    case 3:
      return { x: v.y, y: -v.x };
    default:
      return v;
  }
}

/** The round close button of the bottle focus view. */
export const CLOSE_SIZE = 64;
/** On a tablet the full-screen bottle stops growing here. */
const FOCUS_MAX_WIDTH = 400;
/** Height over width; nearly constant, since the whole bottle scales with its width. */
const BOTTLE_ASPECT = bottleGeometry(200).H / 200;

/**
 * Where the full-screen bottle and its close button go, in the focus layer's coordinates.
 * Portrait: the button is centred at the bottom and the bottle in the space above it.
 * Landscape: the button sits at the right edge, vertically centred, and the bottle is
 * centred in the full height, kept clear of the button on both sides so it stays centred.
 */
export function focusLanding(
  w: number,
  h: number,
  insets: Insets,
  landscape: boolean,
): { bottle: Rect; close: Rect } {
  if (landscape) {
    const top = insets.top + space.xxl;
    const room = Math.max(120, h - top - insets.bottom - space.xxl);
    const side = Math.max(insets.left, insets.right) + space.xl + CLOSE_SIZE + space.xxl;
    const width = Math.floor(Math.min(FOCUS_MAX_WIDTH, w - side * 2, room / BOTTLE_ASPECT));
    const height = bottleGeometry(width).H;
    const safeH = h - insets.top - insets.bottom;
    return {
      bottle: { x: (w - width) / 2, y: top + (room - height) / 2, w: width, h: height },
      close: {
        x: w - insets.right - space.xl - CLOSE_SIZE,
        y: insets.top + (safeH - CLOSE_SIZE) / 2,
        w: CLOSE_SIZE,
        h: CLOSE_SIZE,
      },
    };
  }
  const top = insets.top + space.xxl;
  const bottom = insets.bottom + space.xl + CLOSE_SIZE + space.xxl;
  const room = Math.max(120, h - top - bottom);
  const width = Math.floor(Math.min(FOCUS_MAX_WIDTH, w - space.xxxl * 2, room / BOTTLE_ASPECT));
  const height = bottleGeometry(width).H;
  return {
    bottle: { x: (w - width) / 2, y: top + (room - height) / 2, w: width, h: height },
    close: {
      x: (w - CLOSE_SIZE) / 2,
      y: h - insets.bottom - space.xl - CLOSE_SIZE,
      w: CLOSE_SIZE,
      h: CLOSE_SIZE,
    },
  };
}
