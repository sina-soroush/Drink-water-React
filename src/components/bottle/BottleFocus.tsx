import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { BackHandler, Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic } from '../../lib/feedback';
import { focusLanding, isLandscape, type Rect } from '../../lib/layout';
import { formatVolume } from '../../lib/units';
import { useHydration } from '../../store/HydrationProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { motion, radius } from '../../theme/tokens';
import { GlassCard } from '../ui/GlassCard';
import { PressableScale } from '../ui/PressableScale';
import { requestMotionAccess } from './deviceMotion';
import { FluidBottle } from './FluidBottle';

/**
 * Tap the card's bottle and it flies to the middle of the screen, over everything (tab
 * bar included), to be tilted, shaken and stirred (`FluidBottle`). The round button (at
 * the bottom; at the right edge in landscape), Escape (web) or Back (Android) flies it
 * home again. Turning the phone while it is open lands it afresh in the new shape.
 *
 * A layer drawn over the app rather than a `Modal`: on the web a Modal is portalled to
 * the page's body, outside the phone frame of the desktop demo.
 */
type Source = RefObject<View | null>;

type FocusApi = {
  /** Call from the tap itself: iOS Safari only asks for motion access inside a tap. */
  open: (source: Source) => void;
  /** The full-screen copy stands in for the card's bottle, which should draw nothing. */
  covering: boolean;
};

const FocusContext = createContext<FocusApi>({ open: () => {}, covering: false });
export const useBottleFocus = () => useContext(FocusContext);

export function BottleFocusProvider({ children }: { children: React.ReactNode }) {
  const [source, setSource] = useState<Source | null>(null);
  const [covering, setCovering] = useState(false);
  const current = useRef<Source | null>(null);

  const open = useCallback((next: Source) => {
    if (current.current) return;
    current.current = next;
    // The app behind is hidden from screen readers in this same render. Focus must not stay
    // inside it (Chrome then refuses aria-hidden), so let go of it now; Close takes it next.
    if (Platform.OS === 'web' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    requestMotionAccess();
    haptic.select();
    setSource(next);
  }, []);
  const onShown = useCallback(() => setCovering(true), []);
  const onClosed = useCallback(() => {
    const opened = current.current;
    current.current = null;
    setCovering(false);
    setSource(null);
    // Keyboard users land back on the bottle they opened.
    if (Platform.OS === 'web') opened?.current?.focus();
  }, []);

  const api = useMemo(() => ({ open, covering }), [open, covering]);
  const focused = source !== null;
  return (
    <FocusContext.Provider value={api}>
      <View
        style={styles.flex}
        importantForAccessibility={focused ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={focused}
        aria-hidden={focused || undefined}
      >
        {children}
      </View>
      {source ? <FocusLayer source={source} onShown={onShown} onClosed={onClosed} /> : null}
    </FocusContext.Provider>
  );
}

/** How far the close button travels in with the flight. */
const CLOSE_SLIDE = 16;

function FocusLayer({
  source,
  onShown,
  onClosed,
}: {
  source: Source;
  onShown: () => void;
  onClosed: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { todayTotalMl, goalMl, settings } = useHydration();
  const rootRef = useRef<View>(null);
  const closeRef = useRef<View>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [landed, setLanded] = useState(false);
  const started = useRef(false);
  const closing = useRef(false);

  /** 0 = on the card, 1 = landed. Drives the flight, the backdrop and the button. */
  const p = useSharedValue(0);
  const shown = useSharedValue(0);
  const from = useSharedValue<Rect>({ x: 0, y: 0, w: 1, h: 1 });
  // The layer's own size (inside the desktop phone frame too) decides the shape.
  const landscape = size ? isLandscape(size.w, size.h) : false;
  const layout = useMemo(
    () => (size ? focusLanding(size.w, size.h, insets, landscape) : null),
    [size, insets, landscape],
  );
  const to = layout?.bottle ?? null;

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (!size || size.w !== width || size.h !== height) setSize({ w: width, h: height });
  };

  /** Where the card's bottle is, relative to this layer (both measured in the window). */
  const measureSource = useCallback(
    (done: (r: Rect | null) => void) => {
      const layer = rootRef.current;
      const card = source.current;
      if (!layer || !card) {
        done(null);
        return;
      }
      layer.measureInWindow((lx, ly) =>
        card.measureInWindow((x, y, w, h) => done(w > 0 ? { x: x - lx, y: y - ly, w, h } : null)),
      );
    },
    [source],
  );

  // Take off once this layer has a size and the card's bottle has been found.
  useEffect(() => {
    if (!to || started.current) return;
    started.current = true;
    measureSource((r) => {
      from.value = r ?? { ...to, x: to.x + to.w * 0.05, y: to.y + to.h * 0.05, w: to.w * 0.9 };
      shown.value = 1;
      onShown();
      p.value = withTiming(
        1,
        { duration: motion.focusOpen, easing: motion.easeOut, reduceMotion: ReduceMotion.Never },
        (finished) => {
          if (finished) runOnJS(setLanded)(true);
        },
      );
    });
  }, [to, measureSource, from, shown, p, onShown]);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    setLanded(false);
    haptic.select();
    // The card may have moved (a resized window), so aim at where it is now.
    measureSource((r) => {
      if (r) from.value = r;
      p.value = withTiming(
        0,
        { duration: motion.focusClose, easing: motion.easeOut, reduceMotion: ReduceMotion.Never },
        (finished) => {
          if (finished) runOnJS(onClosed)();
        },
      );
    });
  }, [measureSource, from, p, onClosed]);

  useEffect(() => {
    if (Platform.OS === 'web') {
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') close();
      };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [close]);

  // Focus moves into the dialog as soon as Close is drawn, not when the flight ends, so it is
  // never left on the page behind. Once is enough: a rotation re-lays Close out in place.
  const hasClose = layout !== null;
  useEffect(() => {
    if (hasClose && Platform.OS === 'web') closeRef.current?.focus();
  }, [hasClose]);

  const flight = useAnimatedStyle(() => {
    // Reduce Motion: no flight, the bottle fades in where it lands.
    if (!to || reduceMotion) return { opacity: shown.value * p.value };
    const t = p.value;
    const f = from.value;
    const k = f.w / to.w;
    return {
      opacity: shown.value,
      transform: [
        { translateX: (f.x - to.x) * (1 - t) },
        { translateY: (f.y - to.y) * (1 - t) },
        { scale: k + (1 - k) * t },
      ],
    };
  }, [to, reduceMotion]);
  const backdrop = useAnimatedStyle(() => ({ opacity: p.value }));
  // It comes in from the edge it sits on: up from the bottom, or in from the right.
  const button = useAnimatedStyle(() => {
    const slide = (1 - p.value) * CLOSE_SLIDE;
    return {
      opacity: p.value,
      transform: reduceMotion ? [] : landscape ? [{ translateX: slide }] : [{ translateY: slide }],
    };
  }, [reduceMotion, landscape]);

  const fill = goalMl > 0 ? todayTotalMl / goalMl : 0;
  const valueText = `${formatVolume(todayTotalMl, settings.unit)} of ${formatVolume(goalMl, settings.unit)}, ${Math.round(fill * 100)} percent`;

  return (
    <View
      ref={rootRef}
      style={StyleSheet.absoluteFill}
      onLayout={onLayout}
      accessibilityViewIsModal
      role="dialog"
      aria-modal
      aria-label="Water bottle"
    >
      <Animated.View style={[StyleSheet.absoluteFill, backdrop]} pointerEvents="none">
        <LinearGradient
          colors={colors.background}
          style={StyleSheet.absoluteFill}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
      </Animated.View>

      {to ? (
        <Animated.View
          style={[styles.bottle, { left: to.x, top: to.y, width: to.w, height: to.h }, flight]}
        >
          <FluidBottle
            width={to.w}
            fill={fill}
            interactive={landed}
            still={reduceMotion}
            accessibilityLabel="Water today"
            accessibilityValueText={valueText}
          />
        </Animated.View>
      ) : null}

      {layout ? (
        <Animated.View
          style={[
            styles.closeHost,
            {
              left: layout.close.x,
              top: layout.close.y,
              width: layout.close.w,
              height: layout.close.h,
            },
            button,
          ]}
          pointerEvents="box-none"
        >
          <PressableScale ref={closeRef} onPress={close} accessibilityLabel="Close">
            <GlassCard strong padding={0} radius={radius.pill}>
              <View style={[styles.close, { width: layout.close.w, height: layout.close.h }]}>
                <Ionicons name="close" size={28} color={colors.text} />
              </View>
            </GlassCard>
          </PressableScale>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // Scaled from its top-left corner, so the flight maths is a plain lerp of the two rects.
  bottle: { position: 'absolute', transformOrigin: '0 0' },
  closeHost: { position: 'absolute' },
  close: { alignItems: 'center', justifyContent: 'center' },
});
