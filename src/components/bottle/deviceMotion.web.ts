import { useEffect } from 'react';
import type { SharedValue } from 'react-native-reanimated';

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

/** Low-pass weight per event (about 60 a second): gravity changes slowly, shakes don't. */
const SMOOTH = 0.15;

export function MotionDriver({
  gravity,
  linear,
}: {
  gravity: SharedValue<Vec2>;
  linear: SharedValue<Vec2>;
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
      if (!learned && Math.abs(raw.y) > 6 && Math.abs(raw.y) > Math.abs(raw.x)) {
        sign = raw.y > 0 ? -1 : 1;
        learned = true;
      }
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
      gravity.value = { x: gx, y: gy };
      const own = e.acceleration;
      linear.value =
        own?.x != null && own.y != null
          ? { x: sign * own.x, y: sign * own.y }
          : { x: ax - gx, y: ay - gy };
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
  }, [gravity, linear]);
  return null;
}
