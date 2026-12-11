import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  Platform,
  StyleSheet,
  View,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
  type FrameInfo,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';

import { useTheme } from '../../theme/ThemeProvider';
import { motion } from '../../theme/tokens';
import { BottleBack, BottleFront, Clip } from './BottleGlass';
import { MotionDriver, STILL, UPRIGHT, type Vec2 } from './deviceMotion';
import {
  chord,
  COLUMNS,
  createField,
  interiorPath,
  interiorPolygon,
  pokeField,
  sloshField,
  solveSurface,
  spanAlong,
  stepField,
  surfacePath,
  waterArea,
  type Field,
  type Poly,
} from './fluid';
import { bottleGeometry, type BottleGeometry } from './geometry';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedGradient = Animated.createAnimatedComponent(LinearGradient);

type Props = {
  width: number;
  /** Fraction of the goal; values above 1 show a full bottle. */
  fill: number;
  /** Takes a finger (or a mouse drag) once the bottle has landed. */
  interactive: boolean;
  /** Reduce Motion: a still, upright surface, no sensors, no finger. */
  still: boolean;
  accessibilityLabel: string;
  accessibilityValueText: string;
};

/** In-plane gravity below this (m/s²): the phone is lying flat, so the water settles upright. */
const FLAT = 3;
/** The card bottle tilts at most this far; the full-screen water starts from there. */
const CARD_TILT = 35;
const TILT = motion.tiltSpring;
/** Finger radius, as a share of the bottle's width. */
const FINGER = 0.08;
/** Finger impulses: moving deeper dents the surface, moving sideways pushes a wave. */
const PUSH = 2;
const SWEEP = 2;
/** A shake (m/s² past a dead zone that hides sensor noise) rocks the water. */
const SHAKE = 90;
const SHAKE_DEAD = 1.5;
/** Turning fast sends a wave across, on top of the surface's own lag. */
const TURN_KICK = 0.12;
/** Wave heights: held under LIMIT and drawn rounded off towards SOFT (shares of the width). */
const LIMIT = 0.3;
const SOFT = 0.18;
/** Idle wave periods (s), matching the card bottle. */
const FRONT_PERIOD = 2.6;
const BACK_PERIOD = 4.3;

type Sim = {
  field: Field;
  /** Where gravity points (deg, clockwise from down), unwrapped so it never jumps by 360. */
  theta: number;
  /** The surface's angle and its speed: it follows `theta` on a spring, which is the slosh. */
  phi: number;
  phiV: number;
  phase: number;
  phaseBack: number;
  /** The finger's last position, for its speed. */
  fingerX: number;
  fingerY: number;
  fingerIn: boolean;
  started: boolean;
  /** The screen's orientation angle at the last reading; −1 until the first one. */
  screenAngle: number;
  /** This frame's surface (see fluid.ts). */
  dx: number;
  dy: number;
  c: number;
  s0: number;
  s1: number;
  deep: number;
  area: number;
  /** Under Reduce Motion, the area last drawn: redraw only when the level moves. */
  drawnArea: number;
};

type Pose = {
  dx: number;
  dy: number;
  c: number;
  s0: number;
  s1: number;
  deep: number;
  wet: boolean;
};
type Paths = { back: string; front: string; crest: string; glow: string };
type Touch = { x: number; y: number; down: boolean };

function newSim(): Sim {
  return {
    field: createField(),
    theta: 0,
    phi: 0,
    phiV: 0,
    phase: 0,
    phaseBack: Math.PI,
    fingerX: 0,
    fingerY: 0,
    fingerIn: false,
    started: false,
    screenAngle: -1,
    dx: 0,
    dy: 1,
    c: 0,
    s0: 0,
    s1: 0,
    deep: 0,
    area: 0,
    drawnArea: -1,
  };
}

/** Solve this frame's surface line, chord and deepest point for the current angle. */
function locate(s: Sim, g: BottleGeometry, poly: Poly, level: number) {
  'worklet';
  const rad = (s.phi * Math.PI) / 180;
  s.dx = -Math.sin(rad);
  s.dy = Math.cos(rad);
  s.area = waterArea(g, poly, level);
  s.c = solveSurface(poly, s.dx, s.dy, s.area);
  const ch = chord(poly, s.dx, s.dy, s.c);
  s.s0 = ch.s0;
  s.s1 = ch.s1;
  s.deep = spanAlong(poly, s.dx, s.dy).hi;
}

function draw(s: Sim, g: BottleGeometry, still: boolean, reach: number): Paths {
  'worklet';
  const surf = { dx: s.dx, dy: s.dy, c: s.c, s0: s.s0, s1: s.s1 };
  // Idle waves shrink in a short chord (water lying in the neck), so they never fill it.
  const idle = still ? 0 : g.amp * Math.min(1, (s.s1 - s.s0) / (g.main.w * 0.6));
  const limit = SOFT * g.W;
  const front = { scale: 1, amp: idle, lambda: g.lambda, phase: s.phase, rise: 0, limit };
  const back = {
    scale: 0.8,
    amp: idle * 0.75,
    lambda: g.lambda,
    phase: s.phaseBack,
    rise: g.amp * 0.6,
    limit,
  };
  return {
    back: surfacePath(s.field, surf, back, reach, true),
    front: surfacePath(s.field, surf, front, reach, true),
    crest: surfacePath(s.field, surf, front, reach, false),
    glow: surfacePath(s.field, surf, { ...front, rise: -3 }, reach, false),
  };
}

function toPose(s: Sim): Pose {
  'worklet';
  return { dx: s.dx, dy: s.dy, c: s.c, s0: s.s0, s1: s.s1, deep: s.deep, wet: s.area > 0 };
}

/** How much a finger at `depth` (px under the surface; negative is above) touches the water. */
function contact(depth: number, r: number) {
  'worklet';
  if (depth < -r) return 0;
  if (depth < r) return (depth + r) / (2 * r);
  return Math.exp(-(depth - r) / (r * 5));
}

/** The dimple a resting finger leaves: deepest just under the surface, fading further down. */
function dimple(depth: number, r: number) {
  'worklet';
  const sink = Math.min(Math.max((depth + 0.3 * r) * 0.5, 0), 0.4 * r);
  return sink * Math.exp(-Math.max(0, depth - 1.5 * r) / (3 * r));
}

/**
 * The full-screen bottle. The glass is the card's; the water is a simulated surface
 * (fluid.ts) that stays level with the world at any angle, sloshes when the phone turns
 * or shakes, and moves under a finger. One frame callback runs it all on the UI thread.
 *
 * The surface is an animated SVG path (`d`), the one exception to "transform and
 * opacity only": a wave that moves under a finger has no transform. It changes no layout.
 */
export function FluidBottle({
  width,
  fill,
  interactive,
  still,
  accessibilityLabel,
  accessibilityValueText,
}: Props) {
  const { colors } = useTheme();
  const g = useMemo(() => bottleGeometry(width), [width]);
  const poly = useMemo(() => interiorPolygon(g), [g]);
  const clipD = useMemo(() => interiorPath(g), [g]);
  // Far enough past the glass that the water reaches every corner at any angle.
  const reach = Math.hypot(g.W, g.H);
  const target = Math.min(Math.max(fill, 0), 1);

  // The first frame is drawn on the JS side, so the water is in place before it moves.
  const [initial] = useState(() => {
    const s = newSim();
    locate(s, g, poly, target);
    return { sim: s, paths: draw(s, g, still, reach) };
  });
  const sim = useSharedValue<Sim>(initial.sim);
  const backD = useSharedValue(initial.paths.back);
  const frontD = useSharedValue(initial.paths.front);
  const crestD = useSharedValue(initial.paths.crest);
  const glowD = useSharedValue(initial.paths.glow);
  const pose = useSharedValue<Pose>(toPose(initial.sim));

  const level = useSharedValue(target);
  useEffect(() => {
    level.value = still
      ? withTiming(target, { duration: 320, easing: motion.easeOut })
      : withSpring(target, motion.waterSpring);
  }, [target, still, level]);

  const stillSv = useSharedValue(still);
  const interactiveSv = useSharedValue(interactive);
  useEffect(() => {
    stillSv.value = still;
    interactiveSv.value = interactive;
  }, [still, interactive, stillSv, interactiveSv]);

  const gravity = useSharedValue<Vec2>(UPRIGHT);
  const linear = useSharedValue<Vec2>(STILL);
  const screenAngle = useSharedValue(-1);
  const touch = useSharedValue<Touch>({ x: 0, y: 0, down: false });

  const onFrame = useCallback(
    (frame: FrameInfo) => {
      'worklet';
      const dt = Math.min(frame.timeSincePreviousFrame ?? 16, 34) / 1000;
      const isStill = stillSv.value;
      if (isStill && sim.value.drawnArea === waterArea(g, poly, level.value)) return;
      sim.modify((s) => {
        'worklet';
        // 1. Where gravity points.
        const gr = gravity.value;
        const angle = screenAngle.value;
        const screenTurned = s.screenAngle >= 0 && angle >= 0 && angle !== s.screenAngle;
        s.screenAngle = angle;
        if (isStill) {
          s.theta = 0;
        } else if (gr.x * gr.x + gr.y * gr.y >= FLAT * FLAT) {
          const raw = (Math.atan2(-gr.x, -gr.y) * 180) / Math.PI;
          let turn = raw - s.theta;
          turn -= 360 * Math.round(turn / 360);
          s.theta += turn;
          // The screen rotated under the water (portrait ↔ landscape): gravity jumped a
          // quarter turn in the screen's frame. Turn the surface with it, so the water
          // stays level with the world instead of swinging round.
          if (screenTurned && s.started) s.phi += turn;
        } else {
          s.theta = 360 * Math.round(s.theta / 360);
        }
        if (!s.started) {
          s.phi = Math.max(-CARD_TILT, Math.min(CARD_TILT, s.theta));
          s.started = true;
        }

        // 2. The surface turns after it on an underdamped spring: the slosh.
        let accel = 0;
        if (isStill) {
          s.phi = 0;
          s.phiV = 0;
        } else {
          accel = (-TILT.stiffness * (s.phi - s.theta) - TILT.damping * s.phiV) / TILT.mass;
          s.phiV += accel * dt;
          s.phi += s.phiV * dt;
        }

        // 3. Where the surface is.
        locate(s, g, poly, level.value);
        const len = s.s1 - s.s0;
        const f = s.field;
        if (isStill || s.area <= 0 || len < 1) {
          f.press.depth = 0;
          s.fingerIn = false;
          return s;
        }

        // 4. What stirs it: turning fast, a shake, a finger.
        sloshField(f, ((-accel * Math.PI) / 180) * len * TURN_KICK * dt);
        const lin = linear.value;
        // Device y points up the screen; along the surface that is lin.x·dy + lin.y·dx.
        const thrown = lin.x * s.dy + lin.y * s.dx;
        const shake = Math.abs(thrown) - SHAKE_DEAD;
        if (shake > 0) sloshField(f, -Math.sign(thrown) * shake * SHAKE * dt);

        const t = touch.value;
        if (t.down && interactiveSv.value) {
          const colW = len / COLUMNS;
          const r = FINGER * g.W;
          const along = t.x * s.dy - t.y * s.dx;
          const depth = t.x * s.dx + t.y * s.dy - s.c;
          const at = (along - s.s0) / colW - 0.5;
          if (s.fingerIn) {
            const vx = (t.x - s.fingerX) / dt;
            const vy = (t.y - s.fingerY) / dt;
            const touching = contact(depth, r);
            pokeField(
              f,
              at,
              r / colW,
              (vx * s.dx + vy * s.dy) * touching * PUSH * dt,
              (vx * s.dy - vy * s.dx) * touching * SWEEP * dt,
            );
          }
          f.press.at = at;
          f.press.radius = r / colW;
          f.press.depth = dimple(depth, r);
          s.fingerX = t.x;
          s.fingerY = t.y;
          s.fingerIn = true;
        } else {
          f.press.depth = 0;
          s.fingerIn = false;
        }

        // 5. The waves move on.
        stepField(f, dt, LIMIT * g.W);
        s.phase += (dt * 2 * Math.PI) / FRONT_PERIOD;
        s.phaseBack += (dt * 2 * Math.PI) / BACK_PERIOD;
        return s;
      }, false);

      const s = sim.value;
      s.drawnArea = isStill ? s.area : -1;
      const paths = draw(s, g, isStill, reach);
      backD.value = paths.back;
      frontD.value = paths.front;
      crestD.value = paths.crest;
      glowD.value = paths.glow;
      pose.value = toPose(s);
    },
    [
      g,
      poly,
      reach,
      sim,
      level,
      stillSv,
      interactiveSv,
      gravity,
      linear,
      screenAngle,
      touch,
      backD,
      frontD,
      crestD,
      glowD,
      pose,
    ],
  );
  useFrameCallback(onFrame);

  const backProps = useAnimatedProps(() => ({ d: backD.value }));
  const frontProps = useAnimatedProps(() => ({ d: frontD.value }));
  const edgeProps = useAnimatedProps(() => ({ d: frontD.value }));
  const crestProps = useAnimatedProps(() => ({ d: crestD.value }));
  const glowProps = useAnimatedProps(() => ({ d: glowD.value }));
  // Light at the surface, darker with depth, along whichever way gravity points now.
  const depthProps = useAnimatedProps(() => {
    const p = pose.value;
    const mid = (p.s0 + p.s1) / 2;
    const top = p.c - g.amp;
    const x1 = mid * p.dy + top * p.dx;
    const y1 = -mid * p.dx + top * p.dy;
    return { x1, y1, x2: x1 + g.H * p.dx, y2: y1 + g.H * p.dy };
  });
  const wetStyle = useAnimatedStyle(() => ({ opacity: pose.value.wet ? 1 : 0 }));

  const handlers = useFinger(touch, interactive && !still);
  const { water } = colors;
  const { main } = g;

  return (
    <View
      ref={handlers.ref}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: accessibilityValueText }}
      aria-valuetext={accessibilityValueText}
      style={[{ width: g.W, height: g.H }, Platform.OS === 'web' && noBrowserGestures]}
      {...handlers.props}
    >
      {still ? null : <MotionDriver gravity={gravity} linear={linear} screenAngle={screenAngle} />}
      <BottleBack g={g} />

      <Animated.View style={[StyleSheet.absoluteFill, wetStyle]} pointerEvents="none">
        <Svg width={g.W} height={g.H}>
          <Defs>
            <ClipPath id="fluid-inside">
              <Path d={clipD} />
            </ClipPath>
            <AnimatedGradient
              id="fluid-water"
              animatedProps={depthProps}
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0" stopColor={water.surface} />
              <Stop offset="0.4" stopColor={water.mid} />
              <Stop offset="1" stopColor={water.deep} />
            </AnimatedGradient>
            {/* Darker towards the walls, so the water reads as a cylinder (as on the card). */}
            <LinearGradient
              id="fluid-edge"
              x1={String(main.x)}
              y1="0"
              x2={String(main.x + main.w)}
              y2="0"
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0" stopColor={water.deep} stopOpacity="0.42" />
              <Stop offset="0.22" stopColor={water.deep} stopOpacity="0" />
              <Stop offset="0.78" stopColor={water.deep} stopOpacity="0" />
              <Stop offset="1" stopColor={water.deep} stopOpacity="0.42" />
            </LinearGradient>
          </Defs>
          <G clipPath="url(#fluid-inside)">
            <AnimatedPath animatedProps={backProps} fill={water.back} />
            <AnimatedPath animatedProps={frontProps} fill="url(#fluid-water)" />
            <AnimatedPath animatedProps={edgeProps} fill="url(#fluid-edge)" />
            <AnimatedPath
              animatedProps={glowProps}
              stroke={water.shine}
              strokeWidth={5}
              strokeOpacity={0.22}
              fill="none"
            />
            <AnimatedPath
              animatedProps={crestProps}
              stroke={water.shine}
              strokeWidth={1.5}
              fill="none"
            />
          </G>
        </Svg>
      </Animated.View>

      {still ? null : (
        <Clip rect={main}>
          {BUBBLES.map((b, i) => (
            <FluidBubble key={i} g={g} pose={pose} {...b} />
          ))}
        </Clip>
      )}

      <BottleFront g={g} id="fluid" />
    </View>
  );
}

/** The browser must not scroll or zoom while a finger plays with the water. */
const noBrowserGestures = { touchAction: 'none' } as unknown as ViewStyle;

/**
 * A finger (phones: a responder; web: pointer events, so a mouse drag works the same)
 * writes its position, in bottle coordinates, into `touch`. The frame callback reads it
 * and works out the speed itself, frame to frame.
 */
function useFinger(touch: SharedValue<Touch>, enabled: boolean) {
  const ref = useRef<View>(null);
  const origin = useRef({ x: 0, y: 0 });
  const down = useRef(false);

  // The bottle has landed (no transform left), so where it is on screen is now fixed,
  // until the phone turns and it lands again: every touch measures it afresh too.
  const measure = useCallback(() => {
    ref.current?.measureInWindow((x, y) => {
      origin.current = { x, y };
    });
  }, []);
  useEffect(() => {
    if (enabled) measure();
  }, [enabled, measure]);

  const move = useCallback(
    (x: number, y: number) => {
      touch.value = { x: x - origin.current.x, y: y - origin.current.y, down: down.current };
    },
    [touch],
  );
  const lift = useCallback(() => {
    down.current = false;
    touch.value = { x: 0, y: 0, down: false };
  }, [touch]);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          measure();
          down.current = true;
          move(e.nativeEvent.pageX, e.nativeEvent.pageY);
        },
        onPanResponderMove: (e) => move(e.nativeEvent.pageX, e.nativeEvent.pageY),
        onPanResponderRelease: lift,
        onPanResponderTerminate: lift,
        onPanResponderTerminationRequest: () => false,
      }),
    [move, lift, measure],
  );

  // Lifting is not always reported when the view goes away mid-drag.
  useEffect(() => {
    if (!enabled) lift();
  }, [enabled, lift]);

  let props: Partial<ViewProps> = {};
  if (enabled && Platform.OS === 'web') {
    props = {
      onPointerDown: (e) => {
        const node = e.currentTarget as unknown as Element | null;
        node?.setPointerCapture?.(e.nativeEvent.pointerId);
        // Synchronous on the web, so this very touch already uses where the bottle is now.
        const box = node?.getBoundingClientRect?.();
        if (box) origin.current = { x: box.left, y: box.top };
        down.current = true;
        move(e.nativeEvent.clientX, e.nativeEvent.clientY);
      },
      onPointerMove: (e) => {
        if (down.current) move(e.nativeEvent.clientX, e.nativeEvent.clientY);
      },
      onPointerUp: lift,
      onPointerCancel: lift,
    };
  } else if (enabled) {
    props = responder.panHandlers;
  }
  return { ref, props };
}

const BUBBLES = [
  { x: 0.22, size: 0.035, duration: 4200, delay: 0 },
  { x: 0.68, size: 0.045, duration: 5200, delay: 1400 },
  { x: 0.45, size: 0.028, duration: 3600, delay: 2600 },
  { x: 0.82, size: 0.035, duration: 4700, delay: 3400 },
  { x: 0.33, size: 0.022, duration: 3900, delay: 2000 },
];

/** Rises from the deepest point to just under the surface, whichever way is up. */
function FluidBubble({
  g,
  pose,
  x,
  size: share,
  duration,
  delay,
}: {
  g: BottleGeometry;
  pose: SharedValue<Pose>;
  x: number;
  /** Diameter as a share of the bottle's width. */
  size: number;
  duration: number;
  delay: number;
}) {
  const size = Math.max(3, Math.round(g.W * share));
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1));
    return () => cancelAnimation(t);
  }, [t, delay, duration]);

  const style = useAnimatedStyle(() => {
    const p = pose.value;
    const from = p.deep - size * 2;
    const to = p.c + g.amp * 2.5;
    const along = p.s0 + x * (p.s1 - p.s0) + Math.sin(t.value * Math.PI * 6) * 3;
    const depth = interpolate(t.value, [0, 1], [from, to]);
    const visible = p.wet && from - to > size * 4;
    return {
      opacity: visible ? interpolate(t.value, [0, 0.15, 0.85, 1], [0, 0.75, 0.75, 0]) : 0,
      transform: [
        { translateX: along * p.dy + depth * p.dx - g.main.x - size / 2 },
        { translateY: -along * p.dx + depth * p.dy - g.main.y - size / 2 },
        { scale: interpolate(t.value, [0, 1], [0.7, 1.15]) },
      ],
    };
  });
  return (
    <Animated.View
      style={[styles.bubble, { width: size, height: size, borderRadius: size / 2 }, style]}
    />
  );
}

const styles = StyleSheet.create({
  bubble: {
    position: 'absolute',
    left: 0,
    top: 0,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.8)',
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
});
