import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useTheme } from '../../theme/ThemeProvider';
import {
  outlinePath,
  shoulderShinePath,
  surfaceY,
  type BottleGeometry,
  type ClipRect,
} from './geometry';

/**
 * The glass itself, shared by the card bottle (`WaterBottle`) and the full-screen one
 * (`FluidBottle`): the tinted back, the outline, light and ticks in front, and the clip
 * views that keep the water inside.
 */

export function Clip({ rect, children }: { rect: ClipRect; children: React.ReactNode }) {
  return (
    <View
      pointerEvents="none"
      style={[
        styles.clip,
        {
          left: rect.x,
          top: rect.y,
          width: rect.w,
          height: rect.h,
          borderTopLeftRadius: rect.rTop,
          borderTopRightRadius: rect.rTop,
          borderBottomLeftRadius: rect.rBottom,
          borderBottomRightRadius: rect.rBottom,
        },
      ]}
    >
      {children}
    </View>
  );
}

export function BottleBack({ g }: { g: BottleGeometry }) {
  const { colors } = useTheme();
  return (
    <Svg width={g.W} height={g.H} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Path d={outlinePath(g, true)} fill={colors.bottle.glass} />
    </Svg>
  );
}

/** Tick marks sit where the surface is at 25, 50 and 75 % of the goal. */
const TICK_LEVELS = [0.25, 0.5, 0.75];

/**
 * `id` prefixes the gradient ids: on the web both bottles are in the page at once, and
 * an SVG `url(#id)` resolves to the first element with that id in the whole document.
 */
export function BottleFront({ g, id }: { g: BottleGeometry; id: string }) {
  const { colors } = useTheme();
  const { bottle } = colors;
  const capX = (g.W - g.capW) / 2;
  const ringW = g.neckW + 6;
  const bodyH = g.H - g.bodyTop;
  const shineW = g.W * 0.07;
  const reflectW = g.W * 0.035;
  const floor = g.H - g.wall;
  const outline = outlinePath(g);
  const shineId = `${id}-glass-shine`;
  const reflectId = `${id}-glass-reflect`;
  return (
    <Svg width={g.W} height={g.H} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={shineId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={bottle.shine} stopOpacity="0.9" />
          <Stop offset="1" stopColor={bottle.shine} stopOpacity="0" />
        </LinearGradient>
        <LinearGradient id={reflectId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={bottle.shine} stopOpacity="0" />
          <Stop offset="0.5" stopColor={bottle.shine} stopOpacity="0.55" />
          <Stop offset="1" stopColor={bottle.shine} stopOpacity="0" />
        </LinearGradient>
      </Defs>

      {/* Thick glass: a soft wide stroke under the crisp outline. */}
      <Path d={outline} stroke={bottle.outline} strokeOpacity={0.22} strokeWidth={7} fill="none" />
      <Path d={outline} stroke={bottle.outline} strokeWidth={2.5} fill="none" />

      {/* Light: along the left shoulder, down the left wall, a thin reflection on the right, the base. */}
      <Path
        d={shoulderShinePath(g)}
        stroke={bottle.shine}
        strokeWidth={3}
        strokeLinecap="round"
        fill="none"
      />
      <Rect
        x={g.W * 0.11}
        y={g.bodyTop + g.W * 0.04}
        width={shineW}
        height={bodyH * 0.5}
        rx={shineW / 2}
        fill={`url(#${shineId})`}
      />
      <Rect
        x={g.W * 0.11}
        y={g.bodyTop + g.W * 0.04 + bodyH * 0.56}
        width={shineW}
        height={shineW}
        rx={shineW / 2}
        fill={bottle.shine}
        opacity={0.35}
      />
      <Rect
        x={g.W * 0.84}
        y={g.bodyTop + bodyH * 0.14}
        width={reflectW}
        height={bodyH * 0.42}
        rx={reflectW / 2}
        fill={`url(#${reflectId})`}
      />
      <Path
        d={`M ${g.bodyR * 0.85} ${floor - 7} Q ${g.W / 2} ${floor - 1.5} ${g.W - g.bodyR * 0.85} ${floor - 7}`}
        stroke={bottle.shine}
        strokeOpacity={0.6}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />

      <G>
        {TICK_LEVELS.map((l, i) => {
          const y = surfaceY(g, l);
          return (
            <Path
              key={l}
              d={`M ${g.W - g.wall - (i === 1 ? 16 : 10)} ${y} L ${g.W - g.wall - 3} ${y}`}
              stroke={bottle.tick}
              strokeWidth={2}
              strokeLinecap="round"
            />
          );
        })}
      </G>

      <Rect
        x={(g.W - ringW) / 2}
        y={g.capH - 1}
        width={ringW}
        height={5}
        rx={2.5}
        fill={bottle.cap}
        opacity={0.75}
      />
      <Rect x={capX} y={0} width={g.capW} height={g.capH} rx={g.capH * 0.35} fill={bottle.cap} />
      <Rect
        x={capX + g.capH * 0.3}
        y={1.5}
        width={g.capW - g.capH * 0.6}
        height={2}
        rx={1}
        fill="rgba(255,255,255,0.45)"
      />
      {[0.25, 0.5, 0.75].map((f) => (
        <Rect
          key={f}
          x={capX + g.capW * f - 1}
          y={g.capH * 0.3}
          width={2}
          height={g.capH * 0.5}
          rx={1}
          fill="rgba(255,255,255,0.35)"
        />
      ))}
    </Svg>
  );
}

const styles = StyleSheet.create({
  clip: { position: 'absolute', overflow: 'hidden' },
});
