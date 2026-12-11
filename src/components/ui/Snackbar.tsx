import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../theme/ThemeProvider';
import { railSpace } from '../../lib/layout';
import { HIT, motion, radius, space } from '../../theme/tokens';
import { GlassCard } from './GlassCard';
import { PressableScale } from './PressableScale';
import { TAB_BAR_SPACE } from './Screen';
import { Text } from './Text';
import { useViewport } from './Viewport';

export interface SnackMessage {
  id: number;
  text: string;
  icon?: keyof typeof Ionicons.glyphMap;
}

type Props = {
  message: SnackMessage | null;
  actionLabel: string;
  onAction: () => void;
  onDismiss: () => void;
  /** Auto-hide delay; the timer restarts for every new message. */
  durationMs?: number;
};

/** Bottom snackbar above the tab bar. Rises in over 240 ms and leaves faster (160 ms). */
export function Snackbar({ message, actionLabel, onAction, onDismiss, durationMs = 4500 }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, landscape } = useViewport();

  useEffect(() => {
    if (!message) return;
    AccessibilityInfo.announceForAccessibility(message.text);
    const timer = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(timer);
  }, [message, durationMs, onDismiss]);

  if (!message) return null;

  return (
    <View
      pointerEvents="box-none"
      style={
        landscape
          ? // No bar at the bottom: low on the screen, centred right of the rail.
            [
              styles.host,
              styles.wideHost,
              {
                bottom: insets.bottom + space.lg,
                left: insets.left + railSpace(width),
                right: insets.right + space.xl,
              },
            ]
          : [styles.host, { bottom: insets.bottom + TAB_BAR_SPACE - space.sm }]
      }
    >
      <Animated.View
        style={landscape && styles.wide}
        key={message.id}
        entering={FadeInUp.duration(motion.enter).easing(motion.easeOut)}
        exiting={FadeOutDown.duration(motion.exit)}
      >
        <GlassCard strong padding={0} radius={radius.lg}>
          <View style={styles.row} accessibilityLiveRegion="polite">
            {message.icon ? <Ionicons name={message.icon} size={18} color={colors.accent} /> : null}
            <Text variant="callout" style={styles.text} numberOfLines={2}>
              {message.text}
            </Text>
            <PressableScale
              onPress={onAction}
              accessibilityLabel={`${actionLabel}: ${message.text}`}
              style={[styles.action, { backgroundColor: colors.accentFill }]}
            >
              <Ionicons name="arrow-undo" size={16} color={colors.onAccent} />
              <Text variant="caption" tone="onAccent">
                {actionLabel}
              </Text>
            </PressableScale>
          </View>
        </GlassCard>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: space.lg, right: space.lg },
  wideHost: { alignItems: 'center' },
  wide: { width: '100%', maxWidth: 480 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    paddingVertical: space.sm,
  },
  text: { flex: 1 },
  action: {
    minHeight: HIT - 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
  },
});
