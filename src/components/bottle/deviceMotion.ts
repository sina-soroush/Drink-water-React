import { Platform } from 'react-native';
import {
  SensorType,
  useAnimatedReaction,
  useAnimatedSensor,
  type SharedValue,
} from 'react-native-reanimated';

/**
 * The phone's motion for the full-screen bottle, in the frame of the screen as it is drawn
 * (Reanimated turns its readings with the interface, so landscape needs nothing more) and
 * Reanimated's (iOS) convention: x to the right, y up the screen, m/s².
 *
 * - `gravity` points down: held upright it reads y ≈ −9.81.
 * - `linear` is what the phone's own movement adds, pointing the way the water is thrown
 *   (against the push).
 * - `screenAngle` is the interface's orientation (0, 90, 180 or 270), written with each
 *   gravity reading, so the bottle can tell the screen turning from the phone turning.
 *
 * `deviceMotion.web.ts` gives the same values from the browser's `devicemotion` event.
 */
export type Vec2 = { x: number; y: number };

export const UPRIGHT: Vec2 = { x: 0, y: -9.81 };
export const STILL: Vec2 = { x: 0, y: 0 };

/** Phones ask no permission for motion. */
export function requestMotionAccess(): void {}

// Reanimated's accelerometer is the raw one on iOS (gravity included) but Android's
// linear acceleration (gravity taken out); both share the gravity sensor's signs.
const INCLUDES_GRAVITY = Platform.OS === 'ios';

/** Phones only: feeds the sensors into the shared values, on the UI thread, while mounted. */
export function MotionDriver({
  gravity,
  linear,
  screenAngle,
}: {
  gravity: SharedValue<Vec2>;
  linear: SharedValue<Vec2>;
  screenAngle: SharedValue<number>;
}) {
  const grav = useAnimatedSensor(SensorType.GRAVITY, { interval: 'auto' });
  const accel = useAnimatedSensor(SensorType.ACCELEROMETER, { interval: 'auto' });
  useAnimatedReaction(
    () => grav.sensor.value,
    (v) => {
      // Before its first reading the sensor reports zeros: keep the defaults until then.
      if (v.x * v.x + v.y * v.y + v.z * v.z < 0.01) return;
      gravity.value = { x: v.x, y: v.y };
      screenAngle.value = v.interfaceOrientation;
    },
  );
  useAnimatedReaction(
    () => accel.sensor.value,
    (v) => {
      if (!INCLUDES_GRAVITY) {
        linear.value = { x: v.x, y: v.y };
        return;
      }
      const g = gravity.value;
      // Until gravity has a reading, the raw value would look like one big shake.
      const known = g.x * g.x + g.y * g.y > 1;
      linear.value = known ? { x: v.x - g.x, y: v.y - g.y } : { x: 0, y: 0 };
    },
  );
  return null;
}
