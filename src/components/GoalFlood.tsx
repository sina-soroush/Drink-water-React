import { Ionicons } from '@expo/vector-icons';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { haptic } from '../lib/feedback';
import { useTheme } from '../theme/ThemeProvider';
import { motion, radius, space } from '../theme/tokens';
import { crestPath, wavePath } from './bottle/geometry';
import { Text } from './ui/Text';

/**
 * Goal reached: water floods up over the whole screen (tab bar included), holds behind a
 * badge, then drains away. Plays at most once a day, so it is allowed to be big.
 * Purely decorative: it never takes a tap, and the screen reader hears the announcement
 * HomeScreen makes, not this layer.
 */
type Run = { key: number; title: string; detail?: string };
type FloodApi = { play: (run: Omit<Run, 'key'>) => void };

const FloodContext = createContext<FloodApi>({ play: () => {} });
export const useGoalFlood = () => useContext(FloodContext);

/** Timeline (ms). Rising is slower than draining: the arrival is the moment, the exit just clears. */
const DELAY = 350;
const RISE = 1000;
const HOLD = 750;
const DRAIN = 800;
const TOTAL = DELAY + RISE + HOLD + DRAIN;
/** Reduce Motion: the badge alone. */
const BADGE_ONLY = 2600;

export function GoalFloodProvider({ children }: { children: React.ReactNode }) {
  const [run, setRun] = useState<Run | null>(null);
  const play = useCallback(
    (next: Omit<Run, 'key'>) => setRun((r) => ({ key: (r?.key ?? 0) + 1, ...next })),
    [],
  );
  const api = useMemo(() => ({ play }), [play]);
  return (
    <FloodContext.Provider value={api}>
      {children}
      <FloodLayer run={run} onDone={() => setRun(null)} />
    </FloodContext.Provider>
  );
}

function FloodLayer({ run, onDone }: { run: Run | null; onDone: () => void }) {
  const reduceMotion = useReducedMotion();
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (!size || size.w !== width || size.h !== height) setSize({ w: width, h: height });
  };

  const done = useRef(onDone);
  done.current = onDone;
  const runKey = run?.key;
  useEffect(() => {
    if (runKey === undefined) return;
    const timers = [setTimeout(() => done.current(), reduceMotion ? BADGE_ONLY : TOTAL)];
    // A soft bump as the water closes over the top.
    if (!reduceMotion) timers.push(setTimeout(haptic.splash, DELAY + RISE * 0.85));
    return () => timers.forEach(clearTimeout);
  }, [runKey, reduceMotion]);

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={onLayout}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      {run && size ? (
        <React.Fragment key={run.key}>
          {!reduceMotion && <Flood w={size.w} h={size.h} />}
          <Badge
            title={run.title}
            detail={run.detail}
            enterAt={reduceMotion ? 0 : DELAY + RISE * 0.7}
            exitAt={reduceMotion ? BADGE_ONLY - motion.exit : DELAY + RISE + HOLD}
          />
        </React.Fragment>
      ) : null}
    </View>
  );
}

const BUBBLE_COUNT = 18;
const rand = (i: number) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

function Flood({ w, h }: { w: number; h: number }) {
  const { colors } = useTheme();
  const water = colors.water;
  const amp = Math.min(18, Math.max(10, w * 0.035));
  const lambda = w * 0.75;
  // Wider than the screen, so a gentle sway never shows a corner.
  const bodyW = w * 1.6;
  const stripW = bodyW + lambda;
  // Tall enough to still cover the bottom edge with the surface above the top and the body swaying.
  const stripH = h * 1.15 + amp * 6 + 40;
  const fillD = useMemo(() => wavePath(bodyW, stripH, amp, lambda), [bodyW, stripH, amp, lambda]);
  const crestD = useMemo(() => crestPath(bodyW, amp, lambda), [bodyW, amp, lambda]);

  const p = useSharedValue(0);
  const front = useSharedValue(0);
  const back = useSharedValue(-lambda / 2);
  const sway = useSharedValue(0);
  useEffect(() => {
    const inOut = motion.easeInOut;
    p.value = withDelay(
      DELAY,
      withSequence(
        withTiming(1, { duration: RISE, easing: inOut }),
        withDelay(HOLD, withTiming(0, { duration: DRAIN, easing: inOut })),
      ),
    );
    const linear = Easing.linear;
    front.value = withRepeat(withTiming(-lambda, { duration: 1500, easing: linear }), -1);
    back.value = withRepeat(withTiming(-lambda * 1.5, { duration: 2300, easing: linear }), -1);
    sway.value = withRepeat(withTiming(Math.PI * 2, { duration: 2400, easing: linear }), -1);
    return () => [p, front, back, sway].forEach((v) => cancelAnimation(v));
  }, [p, front, back, sway, lambda]);

  // The surface travels from below the bottom edge to above the top, troughs included.
  const below = h + amp * 2 + 8;
  const above = -amp * 3 - 24;
  const bodyStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(p.value, [0, 1], [below, above]) },
      { rotate: `${Math.sin(sway.value) * 2.5 * (1 - p.value * 0.6)}deg` },
    ],
  }));
  const frontStyle = useAnimatedStyle(() => ({ transform: [{ translateX: front.value }] }));
  const backStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: back.value }, { translateY: -amp * 0.8 }],
  }));

  const strip = {
    position: 'absolute' as const,
    top: -amp,
    left: 0,
    width: stripW,
    height: stripH,
  };
  return (
    <Animated.View
      style={[
        styles.flood,
        {
          left: (w - bodyW) / 2,
          width: bodyW,
          height: stripH,
          transformOrigin: `${bodyW / 2}px 0px`,
        },
        bodyStyle,
      ]}
    >
      <Animated.View style={[strip, backStyle]}>
        <Svg width={stripW} height={stripH}>
          <Path d={fillD} fill={water.back} />
        </Svg>
      </Animated.View>
      <Animated.View style={[strip, frontStyle]}>
        <Svg width={stripW} height={stripH}>
          <Defs>
            <LinearGradient id="flood-water" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={water.surface} stopOpacity="0.96" />
              <Stop offset="0.3" stopColor={water.mid} stopOpacity="0.96" />
              <Stop offset="1" stopColor={water.deep} stopOpacity="0.98" />
            </LinearGradient>
          </Defs>
          <Path d={fillD} fill="url(#flood-water)" />
          <Path
            d={crestD}
            stroke={water.shine}
            strokeWidth={8}
            strokeOpacity={0.25}
            fill="none"
            transform="translate(0 4)"
          />
          <Path d={crestD} stroke={water.shine} strokeWidth={2.5} fill="none" />
        </Svg>
      </Animated.View>
      {Array.from({ length: BUBBLE_COUNT }, (_, i) => (
        <FloodBubble key={i} index={i} bodyW={bodyW} w={w} h={h} />
      ))}
    </Animated.View>
  );
}

function FloodBubble({
  index,
  bodyW,
  w,
  h,
}: {
  index: number;
  bodyW: number;
  w: number;
  h: number;
}) {
  const size = 5 + Math.round(rand(index + 1) * 9);
  const left = (bodyW - w) / 2 + rand(index + 30) * w;
  const duration = 900 + rand(index + 60) * 900;
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(
      DELAY + rand(index + 90) * 900,
      withRepeat(withTiming(1, { duration, easing: Easing.out(Easing.quad) }), -1),
    );
    return () => cancelAnimation(t);
  }, [t, index, duration]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value === 0 ? 0 : interpolate(t.value, [0, 0.15, 0.8, 1], [0, 0.85, 0.85, 0]),
    transform: [
      {
        translateY: interpolate(t.value, [0, 1], [h * (0.55 + rand(index + 120) * 0.4), size * 2]),
      },
      { translateX: Math.sin(t.value * Math.PI * 4 + index) * 6 },
      { scale: interpolate(t.value, [0, 1], [0.6, 1]) },
    ],
  }));
  return (
    <Animated.View
      style={[styles.bubble, { left, width: size, height: size, borderRadius: size / 2 }, style]}
    />
  );
}

function Badge({
  title,
  detail,
  enterAt,
  exitAt,
}: {
  title: string;
  detail?: string;
  enterAt: number;
  exitAt: number;
}) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    // Reanimated skips every animation under Reduce Motion; this fade must still play, or
    // the badge would show and hide in one frame. Only its movement is dropped (below).
    const keep = ReduceMotion.Never;
    t.value = withDelay(
      enterAt,
      withSequence(
        keep,
        withTiming(1, { duration: motion.enter, easing: motion.easeOut, reduceMotion: keep }),
        withDelay(
          Math.max(0, exitAt - enterAt - motion.enter),
          withTiming(0, { duration: motion.exit, easing: motion.easeOut, reduceMotion: keep }),
          keep,
        ),
      ),
      keep,
    );
    return () => cancelAnimation(t);
  }, [t, enterAt, exitAt]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value,
    transform: reduceMotion
      ? []
      : [{ scale: interpolate(t.value, [0, 1], [0.92, 1]) }, { translateY: (1 - t.value) * 10 }],
  }));
  return (
    <View style={styles.badgeHost} pointerEvents="none">
      <Animated.View style={[styles.badge, style]}>
        <View style={[styles.trophy, { backgroundColor: colors.accentFill }]}>
          <Ionicons name="trophy" size={22} color={colors.onAccent} />
        </View>
        <View>
          <Text variant="title" style={{ color: colors.accentFill }}>
            {title}
          </Text>
          {detail ? (
            <Text variant="callout" style={styles.detail}>
              {detail}
            </Text>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  flood: { position: 'absolute', top: 0 },
  bubble: {
    position: 'absolute',
    top: 0,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.85)',
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  badgeHost: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.md,
    paddingRight: space.xxl,
    paddingVertical: space.md,
    borderRadius: radius.pill,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 12px 32px rgba(0,30,80,0.35)',
  },
  trophy: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // On the white badge in both themes, so a fixed dark ink (7.5:1+), not the theme's text colour.
  detail: { color: '#06263A' },
});
