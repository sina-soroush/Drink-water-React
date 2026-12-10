import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassCard } from '../components/ui/GlassCard';
import { Text } from '../components/ui/Text';
import { useTheme } from '../theme/ThemeProvider';
import { HIT, motion, radius, space } from '../theme/tokens';

type IconName = keyof typeof Ionicons.glyphMap;

const ICONS: Record<string, { active: IconName; idle: IconName; label: string }> = {
  Today: { active: 'water', idle: 'water-outline', label: 'Today' },
  History: { active: 'stats-chart', idle: 'stats-chart-outline', label: 'History' },
  Settings: { active: 'settings', idle: 'settings-outline', label: 'Settings' },
};

const PAD = 6;

/** Floating glass pill with a sliding highlight behind the active tab. */
export function GlassTabBar({ state, navigation }: BottomTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const tabWidth = width > 0 ? (width - PAD * 2) / state.routes.length : 0;

  const highlightStyle = useAnimatedStyle(
    () => ({
      transform: [
        {
          translateX: withTiming(state.index * tabWidth, {
            duration: motion.enter,
            easing: motion.easeOut,
          }),
        },
      ],
    }),
    [state.index, tabWidth],
  );

  return (
    <View
      pointerEvents="box-none"
      style={[styles.host, { paddingBottom: Math.max(insets.bottom, space.md) }]}
    >
      <GlassCard strong padding={0} radius={radius.pill} style={styles.bar}>
        <View
          accessibilityRole="tablist"
          style={styles.row}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        >
          {tabWidth > 0 && (
            <Animated.View
              style={[
                styles.highlight,
                { width: tabWidth, backgroundColor: colors.accentFill },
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
                style={styles.tab}
              >
                <Ionicons name={focused ? meta.active : meta.idle} size={20} color={color} />
                <Text variant="caption" style={{ color }}>
                  {meta.label}
                </Text>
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
  bar: { width: '100%', maxWidth: 420 },
  row: { flexDirection: 'row', padding: PAD },
  highlight: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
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
});
