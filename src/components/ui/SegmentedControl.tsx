import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { useTheme } from '../../theme/ThemeProvider';
import { HIT, motion, radius, space } from '../../theme/tokens';
import { Text } from './Text';

export interface Segment<T extends string | number> {
  value: T;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  accessibilityLabel?: string;
}

type Props<T extends string | number> = {
  segments: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
};

const PAD = 4;

/** A radio group with a sliding thumb (transform only, 240 ms ease-out). */
export function SegmentedControl<T extends string | number>({
  segments,
  value,
  onChange,
  accessibilityLabel,
}: Props<T>) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    segments.findIndex((s) => s.value === value),
  );
  const segmentWidth = width > 0 ? (width - PAD * 2) / segments.length : 0;

  const thumbStyle = useAnimatedStyle(
    () => ({
      transform: [
        {
          translateX: withTiming(index * segmentWidth, {
            duration: motion.enter,
            easing: motion.easeOut,
          }),
        },
      ],
    }),
    [index, segmentWidth],
  );

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.track, { backgroundColor: colors.track }]}
    >
      {segmentWidth > 0 && (
        <Animated.View
          style={[
            styles.thumb,
            { width: segmentWidth, backgroundColor: colors.accentFill },
            thumbStyle,
          ]}
        />
      )}
      {segments.map((segment) => {
        const selected = segment.value === value;
        const color = selected ? colors.onAccent : colors.text;
        return (
          <Pressable
            key={String(segment.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            // react-native-web 0.21 reads aria-* only; native reads both.
            aria-checked={selected}
            accessibilityLabel={segment.accessibilityLabel ?? segment.label}
            onPress={() => !selected && onChange(segment.value)}
            style={styles.segment}
          >
            {segment.icon ? <Ionicons name={segment.icon} size={16} color={color} /> : null}
            <Text variant="caption" style={{ color }} numberOfLines={1}>
              {segment.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    borderRadius: radius.md,
    padding: PAD,
  },
  thumb: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: radius.md - PAD,
  },
  segment: {
    flex: 1,
    minHeight: HIT - PAD,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    paddingHorizontal: space.xs,
  },
});
