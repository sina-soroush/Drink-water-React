import React, { useCallback, useEffect, useMemo, useRef, type Ref } from 'react';
import { PanResponder, Platform, StyleSheet, View, type ViewProps } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  SensorType,
  useAnimatedReaction,
  useAnimatedSensor,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Mask, Rect, Stop } from 'react-native-svg';

import { useTheme } from '../../theme/ThemeProvider';
import { motion, type Palette } from '../../theme/tokens';
import { PressableScale } from '../ui/PressableScale';
import { BottleBack, BottleFront, Clip } from './BottleGlass';
import { bottleGeometry, surfaceY, waveLift, type BottleGeometry } from './geometry';
import { useWavePhases, WaterBody } from './WaterBody';

type Props = {
  /** Fraction of the goal; values above 1 show a full bottle. */
  fill: number;
  /** Increment to play a drop-and-splash. */
  splashKey: number;
  width?: number;
  accessibilityLabel: string;
  accessibilityValueText: string;
  /** Makes the bottle a button (the card opens the full-screen view with it). */
  onPress?: () => void;
  accessibilityHint?: string;
  /** Keeps its place but draws nothing, while the full-screen copy stands in for it. */
  hidden?: boolean;
  /** The outer view, for measuring where the bottle is on screen. */
  ref?: Ref<View>;
};

/** Time for the drop to fall from the neck to the surface. */
export const DROP_MS = 380;
const MAX_TILT = 35;
/** Drag or mouse movement: degrees of push per pixel, and the most a push can add. */
const SLOSH_GAIN = 1.1;
const MAX_PUSH = 26;

/**
 * The animated bottle. Everything that moves is a transform on an Animated.View,
 * so on phones it runs on the UI thread at display rate and never touches layout.
 */
export function WaterBottle({
  fill,
  splashKey,
  width = 140,
  accessibilityLabel,
  accessibilityValueText,
  onPress,
  accessibilityHint,
  hidden = false,
  ref,
}: Props) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const animated = !reduceMotion;
  const g = useMemo(() => bottleGeometry(width), [width]);

  const level = useSharedValue(0);
  const sensorTilt = useSharedValue(0);
  const push = useSharedValue(0);
  const tilt = useSharedValue(0);
  const wobble = useSharedValue(0);
  const amp = useSharedValue(1);
  const { front, back } = useWavePhases(g.lambda, animated);

  const target = Math.min(Math.max(fill, 0), 1);
  useEffect(() => {
    level.value = reduceMotion
      ? withTiming(target, { duration: 320, easing: motion.easeOut })
      : withSpring(target, motion.waterSpring);
  }, [target, reduceMotion, level]);

  // The phone's tilt plus any drag push; the water follows with a soft spring, so it sloshes.
  const tiltTarget = useDerivedValue(() =>
    Math.max(-MAX_TILT, Math.min(MAX_TILT, sensorTilt.value + push.value)),
  );
  useAnimatedReaction(
    () => tiltTarget.value,
    (next) => {
      tilt.value = withSpring(next, motion.tiltSpring);
    },
  );
  useEffect(() => {
    if (!reduceMotion) return;
    sensorTilt.value = 0;
    push.value = 0;
  }, [reduceMotion, sensorTilt, push]);

  const lastSplash = useRef(splashKey);
  useEffect(() => {
    if (splashKey === lastSplash.current) return;
    lastSplash.current = splashKey;
    if (reduceMotion) return;
    const dir = splashKey % 2 === 0 ? 1 : -1;
    wobble.value = withDelay(
      DROP_MS,
      withSequence(
        withTiming(5 * dir, { duration: 90, easing: motion.easeOut }),
        withSpring(0, motion.splashWobble),
      ),
    );
    amp.value = withDelay(
      DROP_MS,
      withSequence(
        withTiming(2.4, { duration: 110, easing: motion.easeOut }),
        withSpring(1, motion.splashAmp),
      ),
    );
  }, [splashKey, reduceMotion, wobble, amp]);

  const sloshHandlers = useSlosh(push, animated);
  const showSplash = animated && splashKey > 0;
  const water = { g, colors: colors.water, level, tilt, wobble, amp, front, back };

  const size = { width: g.W, height: g.H };
  const bottle = (
    <View
      ref={onPress ? undefined : ref}
      accessible={!onPress}
      accessibilityRole={onPress ? undefined : 'progressbar'}
      accessibilityLabel={onPress ? undefined : accessibilityLabel}
      accessibilityValue={onPress ? undefined : { text: accessibilityValueText }}
      style={[size, hidden && styles.hidden]}
      {...sloshHandlers}
    >
      {Platform.OS !== 'web' && animated ? <TiltDriver target={sensorTilt} /> : null}

      <BottleBack g={g} />

      <Clip rect={g.neck}>
        <WaterBody {...water} clip={g.neck} bubbles={false} />
      </Clip>
      <Clip rect={g.main}>
        <WaterBody {...water} clip={g.main} bubbles={animated} />
        <Depth
          g={g}
          level={level}
          tilt={tilt}
          wobble={wobble}
          colors={colors.water}
          animated={animated}
        />
        <Meniscus side="left" {...water} />
        <Meniscus side="right" {...water} />
      </Clip>

      {showSplash ? (
        <React.Fragment key={splashKey}>
          <Droplet g={g} level={level} color={colors.water.mid} />
          <SplashParticles g={g} level={level} color={colors.water.mid} seed={splashKey} />
        </React.Fragment>
      ) : null}

      <BottleFront g={g} id="card" />
    </View>
  );
  if (!onPress) return bottle;
  // A button cannot hold a progress bar, so the amount goes in the label (the web
  // ignores accessibilityValue anyway). A sideways drag still sloshes: the slosh
  // responder takes the touch over from the Pressable, which cancels the press.
  return (
    <PressableScale
      ref={ref}
      onPress={onPress}
      accessibilityLabel={`${accessibilityLabel}, ${accessibilityValueText}`}
      accessibilityHint={accessibilityHint}
      style={size}
    >
      {bottle}
    </PressableScale>
  );
}

/**
 * Drag (phones) or move the pointer (web) across the bottle to slosh it. Moving right
 * shoves the glass right, so the water lags and piles up on the left: a clockwise tilt.
 */
function useSlosh(push: SharedValue<number>, enabled: boolean): Partial<ViewProps> {
  const shove = useCallback(
    (dx: number) => {
      const next = Math.max(-MAX_PUSH, Math.min(MAX_PUSH, push.value * 0.5 + dx * SLOSH_GAIN));
      // Shove, hold a beat so the water swings, then let go; the tilt spring makes it slosh back.
      push.value = withSequence(
        withTiming(next, { duration: 70, easing: motion.easeOut }),
        withDelay(140, withTiming(0, { duration: 600, easing: motion.easeInOut })),
      );
    },
    [push],
  );

  const lastX = useRef<number | null>(null);
  const lastDx = useRef(0);
  const responder = useMemo(
    () =>
      PanResponder.create({
        // Claim only horizontal drags, so vertical scrolling still works over the bottle.
        onMoveShouldSetPanResponder: (_, s) =>
          Math.abs(s.dx) > 6 && Math.abs(s.dx) > Math.abs(s.dy),
        onPanResponderGrant: () => {
          lastDx.current = 0;
        },
        onPanResponderMove: (_, s) => {
          shove(s.dx - lastDx.current);
          lastDx.current = s.dx;
        },
        onPanResponderTerminationRequest: () => false,
      }),
    [shove],
  );

  if (!enabled) return {};
  if (Platform.OS === 'web') {
    return {
      onPointerMove: (e) => {
        const x = e.nativeEvent.clientX;
        if (lastX.current !== null) shove(x - lastX.current);
        lastX.current = x;
      },
      onPointerLeave: () => {
        lastX.current = null;
      },
    };
  }
  return responder.panHandlers;
}

/** Phones only: gravity sensor → water angle, computed on the UI thread. */
function TiltDriver({ target }: { target: SharedValue<number> }) {
  const sensor = useAnimatedSensor(SensorType.GRAVITY, { interval: 'auto' });
  useAnimatedReaction(
    () => sensor.sensor.value,
    (v) => {
      // Gravity in the device frame (iOS convention; Reanimated flips Android to match).
      // Upright portrait reads y ≈ -9.8. Lying flat, the in-plane part is tiny: no tilt.
      const planar = Math.sqrt(v.x * v.x + v.y * v.y);
      if (planar < 3) {
        target.value = 0;
        return;
      }
      const roll = (Math.atan2(v.x, -v.y) * 180) / Math.PI;
      // The surface stays level with the world, so it turns against the phone.
      target.value = Math.max(-MAX_TILT, Math.min(MAX_TILT, -roll));
    },
  );
  return null;
}

type WaterProps = {
  g: BottleGeometry;
  colors: Palette['water'];
  level: SharedValue<number>;
  tilt: SharedValue<number>;
  wobble: SharedValue<number>;
  amp: SharedValue<number>;
  front: SharedValue<number>;
  back: SharedValue<number>;
};

const DEPTH_FADE = 28;

/**
 * Volume and light, drawn over the water without turning with it: darker edges so the
 * water reads as a cylinder, and two faint light bands drifting through it. The layer
 * starts below the lowest point of the (tilted) surface and fades in, so it never
 * shades empty glass.
 */
function Depth({
  g,
  level,
  tilt,
  wobble,
  colors,
  animated,
}: Pick<WaterProps, 'g' | 'level' | 'tilt' | 'wobble' | 'colors'> & { animated: boolean }) {
  const { w, h, y } = g.main;
  const height = h + DEPTH_FADE;
  const follow = useAnimatedStyle(() => {
    const a = ((tilt.value + wobble.value) * Math.PI) / 180;
    const lowest = surfaceY(g, level.value) + Math.abs(Math.tan(a)) * (w / 2) + g.amp * 1.5;
    return { transform: [{ translateY: lowest - y }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.depth, { width: w, height }, follow]}>
      <Svg width={w} height={height}>
        <Defs>
          <LinearGradient id="depth-edge" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={colors.deep} stopOpacity="0.42" />
            <Stop offset="0.22" stopColor={colors.deep} stopOpacity="0" />
            <Stop offset="0.78" stopColor={colors.deep} stopOpacity="0" />
            <Stop offset="1" stopColor={colors.deep} stopOpacity="0.42" />
          </LinearGradient>
          <LinearGradient id="depth-fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
            <Stop offset={String(DEPTH_FADE / height)} stopColor="#FFFFFF" stopOpacity="1" />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity="1" />
          </LinearGradient>
          <Mask id="depth-mask">
            <Rect width={w} height={height} fill="url(#depth-fade)" />
          </Mask>
        </Defs>
        <Rect width={w} height={height} fill="url(#depth-edge)" mask="url(#depth-mask)" />
      </Svg>
      <LightBand
        g={g}
        width={w * 0.11}
        period={8000}
        start={0.15}
        animated={animated}
        color={colors.shine}
      />
      <LightBand
        g={g}
        width={w * 0.05}
        period={11000}
        start={0.6}
        animated={animated}
        color={colors.shine}
      />
    </Animated.View>
  );
}

function LightBand({
  g,
  width,
  period,
  start,
  animated,
  color,
}: {
  g: BottleGeometry;
  width: number;
  period: number;
  /** Starting position across the body, 0–1. */
  start: number;
  animated: boolean;
  color: string;
}) {
  const span = g.main.w + width * 4;
  const x = useSharedValue(start * span);
  useEffect(() => {
    if (!animated) return;
    x.value = start * span;
    // Drift right, wrap, repeat: one slow loop at a constant speed.
    const first = (1 - start) * period;
    x.value = withSequence(
      withTiming(span, { duration: first, easing: Easing.linear }),
      withRepeat(
        withSequence(
          withTiming(0, { duration: 0 }),
          withTiming(span, { duration: period, easing: Easing.linear }),
        ),
        -1,
      ),
    );
    return () => cancelAnimation(x);
  }, [animated, period, span, start, x]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value - width * 2 }, { rotate: '14deg' }],
  }));
  const h = g.main.h * 0.75;
  const id = `band-${Math.round(period)}`;
  return (
    <Animated.View style={[styles.band, { top: DEPTH_FADE + 6, width, height: h }, style]}>
      <Svg width={width} height={h}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity="0" />
            <Stop offset="0.35" stopColor={color} stopOpacity="0.5" />
            <Stop offset="1" stopColor={color} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={h} rx={width / 2} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

const MENISCUS_W = 3;
const MENISCUS_H = 9;

/** Where the water meets the glass it climbs a little and catches the light; rides the wave. */
function Meniscus({
  side,
  g,
  colors,
  level,
  tilt,
  wobble,
  amp,
  front,
}: WaterProps & { side: 'left' | 'right' }) {
  const { x, w, y } = g.main;
  const wallX = side === 'left' ? x : x + w; // bottle coordinates
  const dx = wallX - g.W / 2;
  const style = useAnimatedStyle(() => {
    const y0 = surfaceY(g, level.value);
    const a = ((tilt.value + wobble.value) * Math.PI) / 180;
    const lift = waveLift(dx + g.waterW / 2 - front.value, g.amp * amp.value, g.lambda);
    const atWall = y0 + dx * Math.tan(a) - lift;
    // Only on the straight walls: fade out in the shoulders and when nearly empty.
    const visible =
      interpolate(atWall, [g.bodyTop, g.bodyTop + 12], [0, 1], 'clamp') *
      interpolate(level.value, [0.02, 0.06], [0, 1], 'clamp');
    return {
      opacity: visible * 0.85,
      transform: [{ translateY: atWall - y - MENISCUS_H + 3 }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.meniscus,
        side === 'left' ? { left: 0 } : { right: 0 },
        { backgroundColor: colors.shine },
        style,
      ]}
    />
  );
}

const DROP = 14;

function Droplet({
  g,
  level,
  color,
}: {
  g: BottleGeometry;
  level: SharedValue<number>;
  color: string;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    // Gravity accelerates, so the fall is ease-in; the only ease-in in the app.
    t.value = withTiming(1, { duration: DROP_MS, easing: Easing.in(Easing.quad) });
  }, [t]);
  const style = useAnimatedStyle(() => {
    const from = g.capH + 2;
    const to = surfaceY(g, level.value) - DROP * 0.6;
    return {
      opacity: interpolate(t.value, [0, 0.1, 0.85, 1], [0, 1, 1, 0]),
      transform: [
        { translateY: interpolate(t.value, [0, 1], [from, Math.max(from, to)]) },
        { scaleY: interpolate(t.value, [0, 1], [0.9, 1.15]) },
        { rotate: '45deg' },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.drop, { left: g.W / 2 - DROP / 2, backgroundColor: color }, style]}
    />
  );
}

/** Deterministic pseudo-random in [0, 1) so each splash differs but renders stay pure. */
const rand = (seed: number, i: number) => {
  const x = Math.sin(seed * 9301 + i * 49297) * 233280;
  return x - Math.floor(x);
};

function SplashParticles({
  g,
  level,
  color,
  seed,
}: {
  g: BottleGeometry;
  level: SharedValue<number>;
  color: string;
  seed: number;
}) {
  const particles = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => ({
        vx: (rand(seed, i) - 0.5) * g.W * 0.45,
        vy: g.W * (0.18 + rand(seed, i + 10) * 0.18),
        size: 3 + Math.round(rand(seed, i + 20) * 4),
      })),
    [seed, g.W],
  );
  return (
    <>
      {particles.map((p, i) => (
        <Particle key={i} g={g} level={level} color={color} {...p} />
      ))}
    </>
  );
}

function Particle({
  g,
  level,
  color,
  vx,
  vy,
  size,
}: {
  g: BottleGeometry;
  level: SharedValue<number>;
  color: string;
  vx: number;
  vy: number;
  size: number;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(DROP_MS - 20, withTiming(1, { duration: 520, easing: Easing.linear }));
  }, [t]);
  const style = useAnimatedStyle(() => {
    const p = t.value;
    const surface = surfaceY(g, level.value);
    return {
      opacity: p === 0 ? 0 : 1 - p,
      transform: [
        { translateX: vx * p },
        { translateY: surface - size / 2 - vy * 4 * p * (1 - p) },
        { scale: 1 - p * 0.4 },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.particle,
        {
          left: g.W / 2 - size / 2,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
  depth: { position: 'absolute', left: 0, top: 0 },
  band: { position: 'absolute', left: 0 },
  meniscus: {
    position: 'absolute',
    top: 0,
    width: MENISCUS_W,
    height: MENISCUS_H,
    borderRadius: MENISCUS_W / 2,
  },
  drop: {
    position: 'absolute',
    top: 0,
    width: DROP,
    height: DROP,
    borderTopLeftRadius: 1,
    borderTopRightRadius: DROP,
    borderBottomLeftRadius: DROP,
    borderBottomRightRadius: DROP,
  },
  particle: { position: 'absolute', top: 0 },
});
