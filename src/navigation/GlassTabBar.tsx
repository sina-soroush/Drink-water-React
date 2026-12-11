import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassCard } from '../components/ui/GlassCard';
import { Text } from '../components/ui/Text';
import { useViewport } from '../components/ui/Viewport';
import { isCompactRail, railWidth, TAB_BAR_PAD as PAD } from '../lib/layout';
import { useTheme } from '../theme/ThemeProvider';
import { HIT, motion, radius, space } from '../theme/tokens';

type IconName = keyof typeof Ionicons.glyphMap;

const ICONS: Record<string, { active: IconName; idle: IconName; label: string }> = {
  Today: { active: 'water', idle: 'water-outline', label: 'Today' },
  History: { active: 'stats-chart', idle: 'stats-chart-outline', label: 'History' },
  Settings: { active: 'settings', idle: 'settings-outline', label: 'Settings' },
};

/**
 * Floating glass pill with a sliding highlight behind the active tab. Portrait: a row at
 * the bottom. Landscape: a rail on the left, each tab an icon over its label (icons alone
 * on a narrow phone), so the short screen keeps its full height for content.
 */
export function GlassTabBar({ state, navigation }: BottomTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, landscape } = useViewport();
  const compact = landscape && isCompactRail(width);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const count = state.routes.length;
  // The highlight slides along the bar: across it in portrait, down it in landscape.
  const length = landscape ? size.h : size.w;
  const step = length > 0 ? (length - PAD * 2) / count : 0;

  const highlightStyle = useAnimatedStyle(() => {
    const offset = withTiming(state.index * step, {
      duration: motion.enter,
      easing: motion.easeOut,
    });
    return { transform: landscape ? [{ translateY: offset }] : [{ translateX: offset }] };
  }, [state.index, step, landscape]);

  return (
    <View
      pointerEvents="box-none"
      style={
        landscape
          ? [styles.railHost, { left: insets.left + space.sm }]
          : [styles.host, { paddingBottom: Math.max(insets.bottom, space.md) }]
      }
    >
      {/* Keyed by shape, so turning the phone lays the bar out afresh instead of sliding
          the highlight from one axis to the other. */}
      <GlassCard
        key={landscape ? 'rail' : 'bar'}
        strong
        padding={0}
        radius={radius.pill}
        style={landscape ? { width: railWidth(width) } : styles.bar}
      >
        <View
          accessibilityRole="tablist"
          style={landscape ? styles.column : styles.row}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            setSize({ w: width, h: height });
          }}
        >
          {step > 0 && (
            <Animated.View
              style={[
                styles.highlight,
                landscape ? { height: step, right: PAD } : { width: step, bottom: PAD },
                { backgroundColor: colors.accentFill },
                highlightStyle,
              ]}
            />
          )}
          {state.routes.map((route, index) => {
            const focused = state.index === index;
            const meta = ICONS[route.name] ?? {
              active: 'ellipse',
              idle: 'ellipse',
              label: route.name,
            };
            const color = focused ? colors.onAccent : colors.text;
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                aria-selected={focused}
                accessibilityLabel={meta.label}
                onPress={() => {
                  const event = navigation.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !event.defaultPrevented) {
                    if (Platform.OS !== 'web') void Haptics.selectionAsync();
                    navigation.navigate(route.name);
                  }
                }}
                style={landscape ? [styles.railTab, compact && styles.railTabCompact] : styles.tab}
              >
                <Ionicons name={focused ? meta.active : meta.idle} size={20} color={color} />
                {compact ? null : (
                  <Text
                    variant="caption"
                    numberOfLines={1}
                    maxFontSizeMultiplier={landscape ? 1.2 : undefined}
                    style={{ color }}
                  >
                    {meta.label}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: space.xl,
  },
  railHost: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  bar: { width: '100%', maxWidth: 420 },
  row: { flexDirection: 'row', padding: PAD },
  column: { padding: PAD },
  highlight: {
    position: 'absolute',
    top: PAD,
    left: PAD,
    borderRadius: radius.pill,
  },
  tab: {
    flex: 1,
    minHeight: HIT + 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  railTab: {
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 2,
  },
  railTabCompact: { minHeight: HIT + 8 },
});
