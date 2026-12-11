import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { HistoryChart } from '../components/HistoryChart';
import { GlassCard } from '../components/ui/GlassCard';
import { PressableScale } from '../components/ui/PressableScale';
import { Screen } from '../components/ui/Screen';
import { SegmentedControl, type Segment } from '../components/ui/SegmentedControl';
import { Text } from '../components/ui/Text';
import {
  dayKey,
  formatDayRange,
  formatTime,
  lastNDays,
  relativeDayLabel,
  weekdayShort,
  weekLabel,
  type DayKey,
} from '../lib/date';
import { haptic } from '../lib/feedback';
import {
  entriesForDay,
  groupByWeek,
  rangeStats,
  summarizeDays,
  type DaySummary,
  type WeekGroup,
} from '../lib/stats';
import { formatVolume, type Unit } from '../lib/units';
import { useHydration } from '../store/HydrationProvider';
import type { DrinkEntry } from '../store/types';
import { useTheme } from '../theme/ThemeProvider';
import { HIT, motion, space } from '../theme/tokens';

const LIST_DAYS = 30;

type Range = 'week' | 'month';

const RANGE_DAYS: Record<Range, number> = { week: 7, month: LIST_DAYS };

const RANGE_SEGMENTS: Segment<Range>[] = [
  { value: 'week', label: 'Week', accessibilityLabel: 'Last 7 days' },
  { value: 'month', label: 'Month', accessibilityLabel: 'Last 30 days' },
];

type IconName = keyof typeof Ionicons.glyphMap;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function HistoryScreen() {
  const { entries, goals, today, goalMl, settings, streaks } = useHydration();
  const { unit } = settings;
  const [range, setRange] = useState<Range>('week');

  const days = useMemo(
    () => summarizeDays(entries, goals, lastNDays(LIST_DAYS, today)),
    [entries, goals, today],
  );
  const firstDay = entries[0] ? dayKey(entries[0].ts) : today;
  // Only list days since the first drink: empty weeks before you started help no one.
  const weeks = useMemo(() => groupByWeek(days.filter((d) => d.day >= firstDay)), [days, firstDay]);

  if (entries.length === 0) {
    return (
      <Screen title="History" subtitle="Your last 30 days">
        <GlassCard>
          <EmptyHistory />
        </GlassCard>
      </Screen>
    );
  }

  const shown = days.slice(-RANGE_DAYS[range]);
  const stats = rangeStats(shown, firstDay);
  const average = formatVolume(stats.averageMl, unit);
  const onGoal = `${stats.metDays} of ${stats.trackedDays}`;
  const chartLabel =
    range === 'week'
      ? `Last 7 days. ${shown
          .map(
            (d) =>
              `${weekdayShort(d.day)} ${formatVolume(d.totalMl, unit)}${d.met ? ', goal met' : ''}`,
          )
          .join('; ')}`
      : `Last 30 days. Average ${average} a day. Goal met on ${onGoal} days.`;

  return (
    <Screen
      title="History"
      subtitle="Your last 30 days"
      // Landscape: the chart and streaks stay in the left pane while the log scrolls.
      side={
        <>
          <GlassCard>
            <SegmentedControl
              accessibilityLabel="Chart range"
              segments={RANGE_SEGMENTS}
              value={range}
              onChange={(r) => {
                haptic.select();
                setRange(r);
              }}
            />
            <View style={styles.figures}>
              <Figure label="Daily average" value={average} />
              <Figure label="Days on goal" value={onGoal} align="end" />
            </View>
            <Text variant="caption" tone="tertiary" style={styles.rangeText}>
              {formatDayRange(shown[0]?.day ?? today, today)}
            </Text>
            <HistoryChart
              days={shown}
              today={today}
              unit={unit}
              goalMl={goalMl}
              accessibilityLabel={chartLabel}
            />
          </GlassCard>
          <StreakStrip current={streaks.current} best={streaks.best} />
        </>
      }
    >
      {weeks.map((week) => (
        <WeekSection key={week.start} week={week} today={today} unit={unit} entries={entries} />
      ))}
    </Screen>
  );
}

/** A headline number in the chart card: overline label over a title value. */
function Figure({
  label,
  value,
  align = 'start',
}: {
  label: string;
  value: string;
  align?: 'start' | 'end';
}) {
  const end = align === 'end';
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[styles.figure, end && styles.figureEnd]}
    >
      <Text variant="overline" tone="tertiary">
        {label}
      </Text>
      <Text variant="title" numberOfLines={1} style={styles.tabular}>
        {value}
      </Text>
    </View>
  );
}

function StreakStrip({ current, best }: { current: number; best: number }) {
  const { colors } = useTheme();
  return (
    <GlassCard padding={0}>
      <View style={styles.streaks}>
        <StreakCell
          icon="flame"
          iconColor={colors.warning}
          label="Current streak"
          value={plural(current, 'day')}
        />
        <View style={[styles.streakDivider, { backgroundColor: colors.glassBorder }]} />
        <StreakCell
          icon="trophy"
          iconColor={colors.accent}
          label="Best streak"
          value={plural(best, 'day')}
        />
      </View>
    </GlassCard>
  );
}

function StreakCell({
  icon,
  iconColor,
  label,
  value,
}: {
  icon: IconName;
  iconColor: string;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.streakCell} accessible accessibilityLabel={`${label}: ${value}`}>
      <Ionicons name={icon} size={22} color={iconColor} />
      <View style={styles.streakText}>
        <Text variant="headline" numberOfLines={1} style={styles.tabular}>
          {value}
        </Text>
        <Text variant="caption" tone="secondary" numberOfLines={1}>
          {label}
        </Text>
      </View>
    </View>
  );
}

/** A kicker on the gradient over one card of day rows, like a Settings group. */
function WeekSection({
  week,
  today,
  unit,
  entries,
}: {
  week: WeekGroup;
  today: DayKey;
  unit: Unit;
  entries: DrinkEntry[];
}) {
  const met = week.days.filter((d) => d.met).length;
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text variant="overline" tone="tertiary" accessibilityRole="header">
          {weekLabel(week.start, today)}
        </Text>
        <Text variant="caption" tone="tertiary">
          {met} of {week.days.length} on goal
        </Text>
      </View>
      <GlassCard padding={0}>
        {week.days.map((d, i) => (
          <DayRow
            key={d.day}
            summary={d}
            today={today}
            unit={unit}
            entries={entries}
            divider={i > 0}
          />
        ))}
      </GlassCard>
    </View>
  );
}

function DayRow({
  summary,
  today,
  unit,
  entries,
  divider,
}: {
  summary: DaySummary;
  today: DayKey;
  unit: Unit;
  entries: DrinkEntry[];
  divider: boolean;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const { day, totalMl, goalMl, met } = summary;
  const label = relativeDayLabel(day, today);
  const ratio = Math.min(totalMl / goalMl, 1);
  const hasDrinks = totalMl > 0;
  // Today's drinks can be deleted on the Today tab while this row is open.
  const expanded = open && hasDrinks;
  const dayEntries = expanded ? entriesForDay(entries, day) : [];

  const content = (
    <>
      <Ionicons
        name={met ? 'checkmark-circle' : hasDrinks ? 'water' : 'ellipse-outline'}
        size={22}
        color={met ? colors.success : hasDrinks ? colors.accent : colors.textTertiary}
      />
      <View style={styles.dayBody}>
        <View style={styles.dayTop}>
          <Text variant="callout" numberOfLines={1} style={styles.shrink}>
            {label}
          </Text>
          {/* The leading space sits in the gap; it keeps the page text "Today 250 of…", not "Today250". */}
          <Text variant="caption" tone="secondary" style={styles.tabular}>
            {` ${formatVolume(totalMl, unit, false)} of ${formatVolume(goalMl, unit)}`}
          </Text>
        </View>
        <View style={[styles.track, { backgroundColor: colors.track }]}>
          <View
            style={[
              styles.trackFill,
              {
                backgroundColor: met ? colors.success : colors.accentFill,
                transform: [{ scaleX: ratio }],
              },
            ]}
          />
        </View>
      </View>
    </>
  );

  return (
    <View
      style={
        divider && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.glassBorder }
      }
    >
      {hasDrinks ? (
        <PressableScale
          onPress={() => setOpen((o) => !o)}
          pressedScale={0.98}
          accessibilityState={{ expanded }}
          // react-native-web 0.21 reads aria-* only; native reads both.
          aria-expanded={expanded}
          // The visible text, word for word, so the spoken name contains it (WCAG 2.5.3).
          accessibilityLabel={`${label}: ${formatVolume(totalMl, unit, false)} of ${formatVolume(goalMl, unit)}${met ? ', goal met' : ''}`}
          style={styles.dayRow}
        >
          {content}
          <Chevron open={expanded} />
        </PressableScale>
      ) : (
        // Nothing to expand, so not a button (a disabled PressableScale would fade the text).
        <View style={styles.dayRow} accessible accessibilityLabel={`${label}: no drinks`}>
          {content}
          <View style={styles.chevronSpace} />
        </View>
      )}
      {expanded && (
        <Animated.View entering={FadeIn.duration(200)} style={styles.dayEntries}>
          {dayEntries.map((e) => (
            <View key={e.id} style={styles.dayEntry}>
              <Text variant="caption" tone="secondary" numberOfLines={1} style={styles.tabular}>
                {formatTime(e.ts)}
              </Text>
              <Text variant="caption" style={styles.tabular}>
                {formatVolume(e.ml, unit)}
              </Text>
            </View>
          ))}
        </Animated.View>
      )}
    </View>
  );
}

/** Turns to point up while the row is open (transform only; instant under Reduce Motion). */
function Chevron({ open }: { open: boolean }) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    const target = open ? 1 : 0;
    turn.value = reduceMotion
      ? target
      : withTiming(target, {
          duration: open ? motion.enter : motion.exit,
          easing: motion.easeOut,
        });
  }, [open, reduceMotion, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));
  return (
    <Animated.View style={style}>
      <Ionicons name="chevron-down" size={18} color={colors.textTertiary} />
    </Animated.View>
  );
}

function EmptyHistory() {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <Ionicons name="calendar-outline" size={32} color={colors.textTertiary} />
      <Text variant="callout" tone="secondary" style={styles.center}>
        No history yet.{'\n'}Drinks you log on the Today tab show up here.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
  shrink: { flexShrink: 1 },
  figures: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: space.md,
    columnGap: space.lg,
    marginTop: space.xl,
  },
  figure: { gap: 2 },
  figureEnd: { alignItems: 'flex-end' },
  rangeText: { marginTop: space.xs, marginBottom: space.lg },
  streaks: { flexDirection: 'row', alignItems: 'stretch' },
  streakCell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.xl,
    paddingVertical: space.lg,
  },
  streakText: { flexShrink: 1, gap: 2 },
  streakDivider: { width: StyleSheet.hairlineWidth, marginVertical: space.md },
  section: { gap: space.sm },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: space.md,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
    minHeight: HIT + 12,
  },
  dayBody: { flex: 1, gap: space.sm },
  dayTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: space.sm,
  },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  trackFill: { height: 6, borderRadius: 3, transformOrigin: 'left' },
  chevronSpace: { width: 18 },
  dayEntries: { paddingLeft: 54, paddingRight: space.xl, paddingBottom: space.md, gap: space.xs },
  dayEntry: { flexDirection: 'row', justifyContent: 'space-between' },
  empty: { alignItems: 'center', gap: space.sm, padding: space.lg },
});
