import React, { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import type { Palette } from '../../theme/tokens';
import { crestPath, surfaceY, wavePath, type BottleGeometry, type ClipRect } from './geometry';

type Props = {
  g: BottleGeometry;
  /** The clip this copy of the water sits in; positions are converted from bottle coordinates. */
  clip: ClipRect;
  colors: Palette['water'];
  level: SharedValue<number>;
  /** Degrees; positive is clockwise. Tilt and splash wobble are summed. */
  tilt: SharedValue<number>;
  wobble: SharedValue<number>;
  /** Wave height multiplier; spikes briefly on a splash. */
  amp: SharedValue<number>;
  /** Wave phases (translateX), shared by every copy so the clips line up. */
  front: SharedValue<number>;
  back: SharedValue<number>;
  bubbles: boolean;
};

/**
 * The water: an oversized view centred on the surface, so tilt pivots there.
 * WaterBottle renders one copy per clip (body and neck); they share every
 * animated value, so they move as one body of water.
 */
export function WaterBody({
  g,
  clip,
  colors,
  level,
  tilt,
  wobble,
  amp,
  front,
  back,
  bubbles,
}: Props) {
  const stripW = g.waterW + g.lambda;
  const stripH = g.waterH / 2 + g.amp;
  const fillD = useMemo(() => wavePath(g.waterW, stripH, g.amp, g.lambda), [g, stripH]);
  const crestD = useMemo(() => crestPath(g.waterW, g.amp, g.lambda), [g]);

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: surfaceY(g, level.value) },
      { rotate: `${tilt.value + wobble.value}deg` },
    ],
  }));
  const frontStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: front.value }, { scaleY: amp.value }],
  }));
  const backStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: back.value }, { scaleY: 0.7 + amp.value * 0.5 }],
  }));

  // Scale waves about the surface line, so a splash grows the crests, not the water.
  const strip = {
    position: 'absolute' as const,
    top: g.waterH / 2 - g.amp,
    left: 0,
    width: stripW,
    height: stripH,
    transformOrigin: `${stripW / 2}px ${g.amp}px`,
  };
  const gradientId = `water-${Math.round(clip.y)}`;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.body,
        {
          left: g.W / 2 - clip.x - g.waterW / 2,
          top: -g.waterH / 2 - clip.y,
          width: g.waterW,
          height: g.waterH,
        },
        bodyStyle,
      ]}
    >
      <Animated.View style={[strip, backStyle]}>
        <Svg width={stripW} height={stripH}>
          <Path d={fillD} fill={colors.back} />
        </Svg>
      </Animated.View>
      <Animated.View style={[strip, frontStyle]}>
        <Svg width={stripW} height={stripH}>
          <Defs>
            <LinearGradient
              id={gradientId}
              x1="0"
              y1="0"
              x2="0"
              y2={String(g.H)}
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0" stopColor={colors.surface} />
              <Stop offset="0.4" stopColor={colors.mid} />
              <Stop offset="1" stopColor={colors.deep} />
            </LinearGradient>
          </Defs>
          <Path d={fillD} fill={`url(#${gradientId})`} />
          {/* A soft glow just under the crest, then the crisp shine line on it. */}
          <Path
            d={crestD}
            stroke={colors.shine}
            strokeWidth={5}
            strokeOpacity={0.22}
            fill="none"
            transform="translate(0 3)"
          />
          <Path d={crestD} stroke={colors.shine} strokeWidth={1.5} fill="none" />
        </Svg>
      </Animated.View>
      {bubbles && <Bubbles g={g} level={level} />}
    </Animated.View>
  );
}

/** Starts the two wave loops; returns their phases for every WaterBody copy. */
export function useWavePhases(lambda: number, animated: boolean) {
  const front = useSharedValue(0);
  const back = useSharedValue(-lambda / 2);
  useEffect(() => {
    if (!animated) {
      cancelAnimation(front);
      cancelAnimation(back);
      return;
    }
    const linear = Easing.linear;
    front.value = 0;
    front.value = withRepeat(withTiming(-lambda, { duration: 2600, easing: linear }), -1);
    back.value = -lambda / 2;
    back.value = withRepeat(withTiming(-lambda * 1.5, { duration: 4300, easing: linear }), -1);
    return () => {
      cancelAnimation(front);
      cancelAnimation(back);
    };
  }, [animated, lambda, front, back]);
  return { front, back };
}

const BUBBLES = [
  { x: 0.22, size: 5, duration: 4200, delay: 0 },
  { x: 0.68, size: 7, duration: 5200, delay: 1400 },
  { x: 0.45, size: 4, duration: 3600, delay: 2600 },
  { x: 0.82, size: 5, duration: 4700, delay: 3400 },
  { x: 0.33, size: 3, duration: 3900, delay: 2000 },
];

function Bubbles({ g, level }: { g: BottleGeometry; level: SharedValue<number> }) {
  return (
    <>
      {BUBBLES.map((b, i) => (
        <Bubble key={i} g={g} level={level} {...b} />
      ))}
    </>
  );
}

function Bubble({
  g,
  level,
  x,
  size,
  duration,
  delay,
}: {
  g: BottleGeometry;
  level: SharedValue<number>;
  x: number;
  size: number;
  duration: number;
  delay: number;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1));
    return () => cancelAnimation(t);
  }, [t, delay, duration]);

  const left = g.waterW / 2 - g.main.w / 2 + x * g.main.w;
  const end = g.waterH / 2 + g.amp * 2.5; // pops just under the surface

  const style = useAnimatedStyle(() => {
    // Rises from the floor, wherever the surface is.
    const depth = g.H - g.wall - surfaceY(g, level.value);
    const start = g.waterH / 2 + depth;
    return {
      opacity:
        level.value < 0.08 ? 0 : interpolate(t.value, [0, 0.15, 0.85, 1], [0, 0.75, 0.75, 0]),
      transform: [
        { translateY: interpolate(t.value, [0, 1], [start, end]) },
        { translateX: Math.sin(t.value * Math.PI * 6) * 3 },
        { scale: interpolate(t.value, [0, 1], [0.7, 1.15]) },
      ],
    };
  });

  return (
    <Animated.View
      style={[styles.bubble, { left, width: size, height: size, borderRadius: size / 2 }, style]}
    />
  );
}

const styles = StyleSheet.create({
  body: { position: 'absolute' },
  bubble: {
    position: 'absolute',
    top: 0,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.8)',
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
});
