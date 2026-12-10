import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { formatDayMonth, weekdayShort, type DayKey } from '../lib/date';
import type { DaySummary } from '../lib/stats';
import { formatCompact, formatVolume, type Unit } from '../lib/units';
import { useTheme } from '../theme/ThemeProvider';
import { motion, radius, space } from '../theme/tokens';
import { Text } from './ui/Text';

const CHART_H = 140;
const DASHES = 24;
/** Up to a week, every bar gets its weekday and value. Longer ranges get thin bars and a date every 7 days. */
const DETAILED_MAX = 7;
/** Wide enough for "Today" or "29 Nov"; it overflows its narrow column, centred under the bar. */
const AXIS_LABEL_W = 56;

type Props = {
  /** Oldest first, ending today. */
  days: DaySummary[];
  today: DayKey;
  unit: Unit;
  goalMl: number;
  accessibilityLabel: string;
};

/** Bars with a dashed goal line. Bars grow with a short stagger, transforms only. */
export function HistoryChart({ days, today, unit, goalMl, accessibilityLabel }: Props) {
  const { colors } = useTheme();
  const detailed = days.length <= DETAILED_MAX;
  const gap = detailed ? space.sm : 3;
  // 40 ms per bar for a week; a month keeps the whole stagger near 300 ms.
  const stagger = detailed ? 40 : 10;
  const scaleMax = Math.max(goalMl, ...days.map((d) => d.totalMl)) * 1.15;
  const goalY = (goalMl / scaleMax) * CHART_H;
  const last = days.length - 1;

  const axisLabel = (day: DayKey, i: number) => {
    if (day === today) return 'Today';
    if (detailed) return weekdayShort(day);
    return (last - i) % 7 === 0 ? formatDayMonth(day) : '';
  };

  return (
    <View accessible accessibilityLabel={accessibilityLabel}>
      <View style={[styles.plot, { height: CHART_H + 18, gap }]}>
        <View style={[styles.goalLine, { bottom: goalY }]} pointerEvents="none">
          {Array.from({ length: DASHES }, (_, i) => (
            <View key={i} style={[styles.dash, { backgroundColor: colors.textTertiary }]} />
          ))}
        </View>
        {days.map((d, i) => (
          <Bar
            key={d.day}
            delay={i * stagger}
            ratio={d.totalMl / scaleMax}
            label={detailed && d.totalMl > 0 ? formatCompact(d.totalMl, unit) : ''}
            color={d.met ? colors.success : colors.accentFill}
            isToday={d.day === today}
            thin={!detailed}
          />
        ))}
      </View>
      <View style={[styles.axis, { gap }]}>
        {days.map((d, i) => (
          <View key={d.day} style={styles.axisCell}>
            {/* react-native-web caps a numberOfLines text at its parent's width, so the
                label gets a parent wider than the column. */}
            <View style={styles.axisLabel}>
              <Text
                variant="caption"
                tone={d.day === today ? 'primary' : 'tertiary'}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
                style={[styles.center, d.day === today && styles.todayLabel]}
              >
                {axisLabel(d.day, i)}
              </Text>
            </View>
          </View>
        ))}
      </View>
      {/* Each marker and its label stay together when the legend wraps. */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: colors.success }]} />
          <Text variant="caption" tone="secondary">
            Goal met
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: colors.accentFill }]} />
          <Text variant="caption" tone="secondary">
            Below goal
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDash, { backgroundColor: colors.textTertiary }]} />
          <Text variant="caption" tone="secondary">
            Goal {formatVolume(goalMl, unit)}
          </Text>
        </View>
      </View>
    </View>
  );
}

function Bar({
  delay,
  ratio,
  label,
  color,
  isToday,
  thin,
}: {
  delay: number;
  ratio: number;
  label: string;
  color: string;
  isToday: boolean;
  thin: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(0);
  useEffect(() => {
    scale.value = reduceMotion
      ? ratio
      : withDelay(delay, withTiming(ratio, { duration: 520, easing: motion.easeOut }));
  }, [ratio, delay, reduceMotion, scale]);

  const barStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: Math.max(scale.value, 0.001) }],
  }));
  const labelStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -scale.value * CHART_H }],
    opacity: scale.value > 0.02 ? 1 : 0,
  }));

  return (
    <View style={styles.column}>
      {label ? (
        <Animated.View style={[styles.valueLabel, labelStyle]}>
          <Text
            variant="caption"
            tone="secondary"
            style={styles.valueText}
            maxFontSizeMultiplier={1.2}
          >
            {label}
          </Text>
        </Animated.View>
      ) : null}
      <Animated.View
        style={[
          styles.bar,
          thin && styles.thinBar,
          { backgroundColor: color, opacity: isToday ? 1 : 0.85 },
          // A 2 pt ring would swallow a thin bar, so only the wide bars mark today with one.
          isToday && !thin && styles.todayBar,
          barStyle,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { flexDirection: 'row', alignItems: 'flex-end' },
  goalLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dash: { width: 6, height: 2, borderRadius: 1, opacity: 0.8 },
  column: { flex: 1, height: CHART_H, justifyContent: 'flex-end' },
  bar: {
    height: CHART_H,
    borderRadius: radius.sm / 2,
    transformOrigin: 'bottom',
  },
  thinBar: { borderRadius: 2 },
  todayBar: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.85)' },
  valueLabel: { position: 'absolute', bottom: 4, left: -8, right: -8, alignItems: 'center' },
  valueText: { fontSize: 11 },
  axis: { flexDirection: 'row', marginTop: space.sm },
  axisCell: { flex: 1, alignItems: 'center' },
  axisLabel: { width: AXIS_LABEL_W, alignItems: 'center' },
  center: { textAlign: 'center' },
  todayLabel: { fontWeight: '800' },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: space.md,
    rowGap: space.xs,
    marginTop: space.md,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  legendDot: { width: 10, height: 10, borderRadius: 3 },
  legendDash: { width: 14, height: 2, borderRadius: 1 },
});
