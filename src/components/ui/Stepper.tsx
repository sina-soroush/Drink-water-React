import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { HIT, radius, space } from '../../theme/tokens';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

const COMPACT_BUTTON = 36;

type Props = {
  label: string;
  /** Numeric value and range, exposed as aria-valuenow/min/max. */
  value: number;
  min: number;
  max: number;
  valueText: string;
  onDecrement: () => void;
  onIncrement: () => void;
  canDecrement: boolean;
  canIncrement: boolean;
  /** `compact` fits at the end of a settings row: 36 pt buttons (44 pt with hitSlop), callout value. */
  size?: 'regular' | 'compact';
};

/** − value + with an "adjustable" role so screen readers can swipe it up and down. */
export function Stepper({
  label,
  value,
  min,
  max,
  valueText,
  onDecrement,
  onIncrement,
  canDecrement,
  canIncrement,
  size = 'regular',
}: Props) {
  const { colors } = useTheme();
  const compact = size === 'compact';
  const step = (action: string) => {
    if (action === 'increment' && canIncrement) onIncrement();
    if (action === 'decrement' && canDecrement) onDecrement();
  };
  // The value is a focusable slider on web: arrow keys adjust it, as screen-reader users expect.
  const webKeys =
    Platform.OS === 'web'
      ? {
          focusable: true,
          onKeyDown: (e: { key: string; preventDefault: () => void }) => {
            const action =
              e.key === 'ArrowUp' || e.key === 'ArrowRight'
                ? 'increment'
                : e.key === 'ArrowDown' || e.key === 'ArrowLeft'
                  ? 'decrement'
                  : null;
            if (!action) return;
            e.preventDefault();
            step(action);
          },
        }
      : {};
  const button = (icon: 'remove' | 'add', onPress: () => void, enabled: boolean, a11y: string) => (
    <PressableScale
      onPress={onPress}
      disabled={!enabled}
      accessibilityLabel={a11y}
      hitSlop={compact ? (HIT - COMPACT_BUTTON) / 2 : 6}
      style={[compact ? styles.buttonCompact : styles.button, { backgroundColor: colors.track }]}
    >
      <Ionicons name={icon} size={compact ? 18 : 22} color={colors.text} />
    </PressableScale>
  );

  return (
    <View style={[styles.row, compact && styles.rowCompact]}>
      {button('remove', onDecrement, canDecrement, `Decrease ${label}`)}
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value, text: valueText }}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={valueText}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName)}
        {...webKeys}
        style={compact ? styles.valueCompact : styles.value}
      >
        <Text variant={compact ? 'callout' : 'title'} style={{ fontVariant: ['tabular-nums'] }}>
          {valueText}
        </Text>
      </View>
      {button('add', onIncrement, canIncrement, `Increase ${label}`)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rowCompact: { gap: space.sm },
  button: {
    width: HIT + 4,
    height: HIT + 4,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonCompact: {
    width: COMPACT_BUTTON,
    height: COMPACT_BUTTON,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { flex: 1, alignItems: 'center' },
  // Wide enough for "2,000 ml" so the buttons don't shift as the value changes.
  valueCompact: { minWidth: 68, alignItems: 'center' },
});
