import type { TextStyle } from 'react-native';
import { Easing } from 'react-native-reanimated';

type Gradient = readonly [string, string, ...string[]];

/**
 * Every text colour clears 4.5:1 against glass over the lightest gradient stop
 * (and secondary text against the bare gradient). Re-check (see the
 * contrast table in docs/design-style.md) before changing a value.
 */
export interface Palette {
  isDark: boolean;
  background: Gradient;
  text: string;
  textSecondary: string;
  textTertiary: string;
  /** Fill under the blur, so glass still reads where blur is unsupported (Android). */
  glass: string;
  glassStrong: string;
  glassBorder: string;
  blurTint: 'light' | 'dark';
  /** Icons and links drawn on glass. */
  accent: string;
  /** Solid fills that carry white text (4.5:1 or better). */
  accentFill: string;
  onAccent: string;
  success: string;
  successSoft: string;
  danger: string;
  warning: string;
  track: string;
  water: { surface: string; mid: string; deep: string; back: string; shine: string };
  bottle: { glass: string; outline: string; shine: string; cap: string; tick: string };
  confetti: readonly string[];
  shadow: string;
}

const confetti = ['#FFD60A', '#FF6B6B', '#4ADE80', '#60A5FA', '#F472B6', '#FFFFFF'] as const;

export const lightPalette: Palette = {
  isDark: false,
  background: ['#4FACFE', '#21D4FD', '#43E8E1'],
  text: '#06263A',
  textSecondary: 'rgba(6,38,58,0.86)',
  textTertiary: 'rgba(6,38,58,0.82)',
  glass: 'rgba(255,255,255,0.3)',
  glassStrong: 'rgba(255,255,255,0.55)',
  glassBorder: 'rgba(255,255,255,0.6)',
  blurTint: 'light',
  accent: '#003F87',
  accentFill: '#0062CC',
  onAccent: '#FFFFFF',
  success: '#05481C',
  successSoft: 'rgba(5,72,28,0.14)',
  danger: '#8E1B15',
  warning: '#8A4B00',
  track: 'rgba(6,38,58,0.12)',
  water: {
    surface: '#7FE0FF',
    mid: '#1E96FF',
    deep: '#0050C8',
    back: 'rgba(150,225,255,0.75)',
    shine: 'rgba(255,255,255,0.55)',
  },
  bottle: {
    glass: 'rgba(255,255,255,0.22)',
    outline: 'rgba(255,255,255,0.9)',
    shine: 'rgba(255,255,255,0.7)',
    cap: '#0062CC',
    tick: 'rgba(6,38,58,0.35)',
  },
  confetti,
  shadow: 'rgba(0,40,80,0.18)',
};

export const darkPalette: Palette = {
  isDark: true,
  background: ['#070B1F', '#101838', '#1B2B57', '#22396B'],
  text: '#FFFFFF',
  textSecondary: 'rgba(255,255,255,0.78)',
  textTertiary: 'rgba(255,255,255,0.7)',
  glass: 'rgba(255,255,255,0.07)',
  glassStrong: 'rgba(30,40,80,0.72)',
  glassBorder: 'rgba(255,255,255,0.14)',
  blurTint: 'dark',
  accent: '#9CC6FF',
  accentFill: '#1A6FE8',
  onAccent: '#FFFFFF',
  success: '#6EE7A0',
  successSoft: 'rgba(110,231,160,0.1)',
  danger: '#FFA49C',
  warning: '#FFB74D',
  track: 'rgba(255,255,255,0.14)',
  water: {
    surface: '#5AD1FF',
    mid: '#1777F2',
    deep: '#0B3FA8',
    back: 'rgba(90,200,255,0.55)',
    shine: 'rgba(255,255,255,0.4)',
  },
  bottle: {
    glass: 'rgba(255,255,255,0.06)',
    outline: 'rgba(255,255,255,0.5)',
    shine: 'rgba(255,255,255,0.4)',
    cap: '#1A6FE8',
    tick: 'rgba(255,255,255,0.35)',
  },
  confetti,
  shadow: 'rgba(0,0,0,0.4)',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

export const radius = { sm: 12, md: 16, lg: 20, xl: 28, pill: 999 } as const;

/** Minimum touch target (pt) on every pressable. */
export const HIT = 44;

export const type = {
  largeTitle: { fontSize: 34, fontWeight: '800', letterSpacing: -0.6 },
  title: { fontSize: 22, fontWeight: '700', letterSpacing: -0.2 },
  headline: { fontSize: 17, fontWeight: '700' },
  body: { fontSize: 15, fontWeight: '500', lineHeight: 21 },
  callout: { fontSize: 15, fontWeight: '600' },
  caption: { fontSize: 13, fontWeight: '600' },
  overline: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
} as const satisfies Record<string, TextStyle>;

/**
 * Motion recipe (Emil Kowalski's rules): strong ease-out for UI, under 300 ms,
 * exits faster than enters, springs only for things that should feel physical.
 * Always give a spring its mass: Reanimated 4 defaults to mass 4, a much bouncier spring.
 */
export const motion = {
  easeOut: Easing.bezier(0.23, 1, 0.32, 1),
  easeInOut: Easing.bezier(0.77, 0, 0.175, 1),
  pressScale: 0.97,
  pressIn: 100,
  pressOut: 160,
  enter: 240,
  exit: 160,
  /** The bottle's flight to full screen and back: a long trip, so a little longer; back is faster. */
  focusOpen: 300,
  focusClose: 240,
  /** Water level: a little overshoot reads as liquid settling. */
  waterSpring: { damping: 12, stiffness: 90, mass: 1 },
  /** Tilt: soft and wobbly so the surface sloshes. */
  tiltSpring: { damping: 6, stiffness: 60, mass: 1 },
  /** After a splash: the surface rocks back and forth a few times... */
  splashWobble: { damping: 4, stiffness: 120, mass: 1 },
  /**
   * ...while the waves settle without dipping far below normal height. The wave strip is
   * scaled by this value, so a deep undershoot would shrink it and show its bottom edge.
   */
  splashAmp: { damping: 13, stiffness: 90, mass: 1 },
} as const;
