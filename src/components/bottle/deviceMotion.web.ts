import { useEffect } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { toScreenFrame } from '../../lib/layout';

/**
 * Web build of `deviceMotion.ts`: the same values from the browser's `devicemotion`
 * event, so the water tilts in a phone's browser too. Desktop browsers send no motion
 * (or empty events), and the water simply stays upright.
 */
export type Vec2 = { x: number; y: number };

export const UPRIGHT: Vec2 = { x: 0, y: -9.81 };
export const STILL: Vec2 = { x: 0, y: 0 };

type Permission = 'unknown' | 'granted' | 'denied';
type MotionEventStatic = { requestPermission?: () => Promise<'granted' | 'denied'> };

let permission: Permission = 'unknown';
const onGranted = new Set<() => void>();

/**
 * iOS Safari (13+) hides motion until the page asks, and only lets it ask from inside a
 * tap: call this synchronously in the press handler. Elsewhere it does nothing. If the
 * person says no, the water still follows a finger.
 */
export function requestMotionAccess(): void {
  if (typeof window === 'undefined' || permission !== 'unknown') return;
  const motionEvent = (window as unknown as { DeviceMotionEvent?: MotionEventStatic })
    .DeviceMotionEvent;
  if (typeof motionEvent?.requestPermission !== 'function') {
    permission = 'granted';
    return;
  }
  motionEvent
    .requestPermission()
    .then((answer) => {
      permission = answer === 'granted' ? 'granted' : 'denied';
      if (permission === 'granted') onGranted.forEach((fn) => fn());
    })
    .catch(() => {
      permission = 'denied';
    });
}

/**
 * How far the screen is turned from the phone's natural (portrait) orientation: 0, 90,
 * 180 or 270. Older iOS Safari has only the legacy `window.orientation` (−90 for 270).
 */
function readScreenAngle(): number {
  const angle =
    window.screen?.orientation?.angle ??
    (window as unknown as { orientation?: number }).orientation ??
    0;
  return ((angle % 360) + 360) % 360;
}

/** Low-pass weight per event (about 60 a second): gravity changes slowly, shakes don't. */
const SMOOTH = 0.15;

export function MotionDriver({
  gravity,
  linear,
  screenAngle,
}: {
  gravity: SharedValue<Vec2>;
  linear: SharedValue<Vec2>;
  screenAngle: SharedValue<number>;
}) {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    // The spec reports the push against gravity (upright: y ≈ +9.81), the opposite of the
    // phones' convention, so values are flipped. Some browsers have used the other sign:
    // the first clearly upright reading settles it, since whoever just opened the bottle
    // is holding the phone up, with gravity pointing down the screen.
    let sign = -1;
    let learned = false;
    let gx = 0;
    let gy = 0;
    let primed = false;
    const onMotion = (e: DeviceMotionEvent) => {
      const raw = e.accelerationIncludingGravity;
      if (raw?.x == null || raw.y == null) return;
      // The event's axes are fixed to the phone, but a phone on its side draws the page
      // turned: readings are turned into the screen's frame before they are used.
      const angle = readScreenAngle();
      const seen = toScreenFrame({ x: raw.x, y: raw.y }, angle);
      if (!learned && Math.abs(seen.y) > 6 && Math.abs(seen.y) > Math.abs(seen.x)) {
        sign = seen.y > 0 ? -1 : 1;
        learned = true;
      }
      // Smoothed in the phone's own frame, so turning the screen never smears the reading.
      const ax = sign * raw.x;
      const ay = sign * raw.y;
      if (primed) {
        gx += (ax - gx) * SMOOTH;
        gy += (ay - gy) * SMOOTH;
      } else {
        gx = ax;
        gy = ay;
        primed = true;
      }
      const own = e.acceleration;
      const lin =
        own?.x != null && own.y != null
          ? { x: sign * own.x, y: sign * own.y }
          : { x: ax - gx, y: ay - gy };
      gravity.value = toScreenFrame({ x: gx, y: gy }, angle);
      linear.value = toScreenFrame(lin, angle);
      screenAngle.value = angle;
    };
    // Safari may only start sending events once permission arrives: listen again then.
    const listen = () => {
      window.removeEventListener('devicemotion', onMotion);
      window.addEventListener('devicemotion', onMotion);
    };
    listen();
    onGranted.add(listen);
    return () => {
      onGranted.delete(listen);
      window.removeEventListener('devicemotion', onMotion);
    };
  }, [gravity, linear, screenAngle]);
  return null;
}
