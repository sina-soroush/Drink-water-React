import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '../theme/ThemeProvider';

type Props = {
  /** Increment to play; 0 renders nothing. */
  burstKey: number;
  /** Where the burst starts, relative to this overlay. */
  originX: number;
  originY: number;
};

const COUNT = 28;
const rand = (seed: number, i: number) => {
  const x = Math.sin(seed * 7919 + i * 104729) * 10000;
  return x - Math.floor(x);
};

/**
 * Goal reached: confetti and bubbles burst from the bottle, then fall into the rising
 * GoalFlood. Rare, so it may delight. Reduce Motion: nothing (the flood layer shows the badge).
 */
export function Celebration({ burstKey, originX, originY }: Props) {
  const reduceMotion = useReducedMotion();
  if (burstKey === 0 || reduceMotion) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: COUNT }, (_, i) => (
        <Confetto key={`${burstKey}-${i}`} seed={burstKey} index={i} x={originX} y={originY} />
      ))}
    </View>
  );
}

function Confetto({ seed, index, x, y }: { seed: number; index: number; x: number; y: number }) {
  const { colors } = useTheme();
  const p = useMemo(() => {
    const angle = -Math.PI / 2 + (rand(seed, index) - 0.5) * Math.PI * 1.1;
    const speed = 160 + rand(seed, index + 50) * 170;
    return {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      spin: (rand(seed, index + 100) - 0.5) * 900,
      duration: 1300 + rand(seed, index + 150) * 700,
      delay: rand(seed, index + 200) * 140,
      color: colors.confetti[index % colors.confetti.length]!,
      bubble: index % 4 === 0,
      size: 6 + rand(seed, index + 250) * 6,
    };
  }, [seed, index, colors.confetti]);

  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(p.delay, withTiming(1, { duration: p.duration, easing: Easing.linear }));
  }, [t, p]);

  const style = useAnimatedStyle(() => {
    const s = t.value;
    // Ballistic arc: launched with velocity (vx, vy), pulled down by gravity.
    const dx = p.vx * s * 1.2;
    const dy = p.vy * s * 1.6 + 520 * s * s;
    return {
      opacity: s === 0 ? 0 : interpolate(s, [0, 0.7, 1], [1, 1, 0]),
      transform: [
        { translateX: dx },
        { translateY: dy },
        { rotate: `${p.spin * s}deg` },
        { scale: interpolate(s, [0, 0.1, 1], [0.6, 1, 0.8]) },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.piece,
        p.bubble
          ? {
              width: p.size + 4,
              height: p.size + 4,
              borderRadius: p.size,
              borderWidth: 1.5,
              borderColor: 'rgba(255,255,255,0.9)',
              backgroundColor: 'rgba(255,255,255,0.2)',
            }
          : {
              width: p.size * 0.7,
              height: p.size * 1.3,
              borderRadius: 2,
              backgroundColor: p.color,
            },
        { left: x, top: y },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute' },
});
