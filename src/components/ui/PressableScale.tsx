import React, { type Ref } from 'react';
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  type View,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { motion } from '../../theme/tokens';

type Props = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  /** Scale while pressed; keep it subtle (0.95–0.98). */
  pressedScale?: number;
  /** The Pressable itself (not the scaling view inside it), e.g. to focus or measure it. */
  ref?: Ref<View>;
};

/** Every pressable in the app: a quick scale-down so the UI visibly hears the tap. */
export function PressableScale({
  style,
  children,
  pressedScale = motion.pressScale,
  disabled,
  onPressIn,
  onPressOut,
  ref,
  ...rest
}: Props) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled: !!disabled }}
      onPressIn={(e) => {
        scale.value = withTiming(pressedScale, {
          duration: motion.pressIn,
          easing: motion.easeOut,
        });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.value = withTiming(1, { duration: motion.pressOut, easing: motion.easeOut });
        onPressOut?.(e);
      }}
      {...rest}
    >
      <Animated.View style={[style, animatedStyle, disabled && { opacity: 0.45 }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
