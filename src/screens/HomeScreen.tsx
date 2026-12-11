import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { useBottleFocus } from '../components/bottle/BottleFocus';
import { DROP_MS, WaterBottle } from '../components/bottle/WaterBottle';
import { bottleGeometry } from '../components/bottle/geometry';
import { Celebration } from '../components/Celebration';
import { useGoalFlood } from '../components/GoalFlood';
import { RollingNumber } from '../components/RollingNumber';
import { GlassCard } from '../components/ui/GlassCard';
import { PressableScale } from '../components/ui/PressableScale';
import { Screen } from '../components/ui/Screen';
import { Snackbar, type SnackMessage } from '../components/ui/Snackbar';
import { Text } from '../components/ui/Text';
import { useViewport } from '../components/ui/Viewport';
import { formatDayLong, formatTime } from '../lib/date';
import { cupsPerRow } from '../lib/layout';
import { haptic } from '../lib/feedback';
import { formatVolume, type Unit } from '../lib/units';
import { useHydration } from '../store/HydrationProvider';
import type { DrinkEntry } from '../store/types';
import { useTheme } from '../theme/ThemeProvider';
import { HIT, radius, space } from '../theme/tokens';

const CARD_PADDING = space.xl;
/** The bottle takes about half the hero card, within these bounds. */
const BOTTLE_MIN = 112;
const BOTTLE_MAX = 156;
const BOTTLE_SHARE = 0.47;
/**
 * Landscape: the bottle is also held to this share of the screen's height (it is about
 * 1.7 × as tall as it is wide), so the header and the card fit a 320–390 pt tall screen.
 */
const BOTTLE_HEIGHT_SHARE = 0.28;
const BOTTLE_MIN_LANDSCAPE = 88;
/** A cup button is at least this wide; four still share a row on a 360 pt phone (4 × 64 + 3 gaps). */
const CUP_MIN = 64;
/** Narrower than this, the drinks list drops its decorative drop so the amount never wraps. */
const LIST_ICON_MIN = 280;

export function HomeScreen() {
  const { colors } = useTheme();
  const {
    today,
    todayEntries,
    todayTotalMl,
    goalMl,
    settings,
    streaks,
    addDrink,
    removeDrink,
    undo,
  } = useHydration();
  const { unit, cups } = settings;
  const flood = useGoalFlood();
  const focus = useBottleFocus();
  const bottleRef = useRef<View>(null);
  const { landscape, height } = useViewport();
  const [heroWidth, setHeroWidth] = useState(0);
  const [cupsWidth, setCupsWidth] = useState(0);
  const byWidth = Math.min(BOTTLE_MAX, Math.max(BOTTLE_MIN, (heroWidth || 300) * BOTTLE_SHARE));
  const bottleWidth = Math.round(
    landscape
      ? Math.max(BOTTLE_MIN_LANDSCAPE, Math.min(byWidth, height * BOTTLE_HEIGHT_SHARE))
      : byWidth,
  );

  const [splashKey, setSplashKey] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [snack, setSnack] = useState<SnackMessage | null>(null);
  const snackId = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));

  const showSnack = useCallback((text: string, icon: SnackMessage['icon']) => {
    snackId.current += 1;
    setSnack({ id: snackId.current, text, icon });
  }, []);
  const hideSnack = useCallback(() => setSnack(null), []);

  const fill = goalMl > 0 ? todayTotalMl / goalMl : 0;
  const percent = Math.round(fill * 100);
  const remaining = goalMl - todayTotalMl;
  const met = remaining <= 0;

  const onAdd = (ml: number) => {
    const { crossedGoal, totalMl } = addDrink(ml);
    setSplashKey((k) => k + 1);
    haptic.tap();
    later(haptic.splash, DROP_MS);
    if (crossedGoal) {
      later(() => {
        setBurstKey((k) => k + 1);
        flood.play({ title: 'Goal reached!', detail: `${formatVolume(totalMl, unit)} today` });
        haptic.success();
        AccessibilityInfo.announceForAccessibility('Daily goal reached. Well done!');
      }, DROP_MS + 120);
    }
    showSnack(`Added ${formatVolume(ml, unit)}`, 'water');
  };

  const onRemove = (entry: DrinkEntry) => {
    removeDrink(entry.id);
    haptic.remove();
    showSnack(
      `Removed ${formatVolume(entry.ml, unit)} from ${formatTime(entry.ts)}`,
      'trash-outline',
    );
  };

  const onUndo = () => {
    undo();
    haptic.select();
    hideSnack();
  };

  const g = bottleGeometry(bottleWidth);
  // A no-break space keeps "80 ml" together when the status wraps.
  const amount = (ml: number) => formatVolume(ml, unit).replace(' ', '\u00A0');
  const statusText = met
    ? remaining < 0
      ? `Goal reached · +${amount(-remaining)}`
      : 'Goal reached'
    : `${amount(remaining)} to go`;

  return (
    <Screen
      title="Today"
      subtitle={formatDayLong(today)}
      accessory={streaks.current > 0 ? <StreakChip days={streaks.current} /> : null}
      overlay={
        <Snackbar message={snack} actionLabel="Undo" onAction={onUndo} onDismiss={hideSnack} />
      }
      // Cups and drinks still work in a 220 pt pane, so even a small phone gets two panes.
      minMainWidth={220}
      side={
        <View style={styles.hero}>
          <GlassCard padding={CARD_PADDING}>
            <View style={styles.heroRow} onLayout={(e) => setHeroWidth(e.nativeEvent.layout.width)}>
              <WaterBottle
                ref={bottleRef}
                width={bottleWidth}
                fill={fill}
                splashKey={splashKey}
                onPress={() => focus.open(bottleRef)}
                hidden={focus.covering}
                accessibilityHint="Opens the bottle full screen"
                accessibilityLabel="Water today"
                accessibilityValueText={`${formatVolume(todayTotalMl, unit)} of ${formatVolume(goalMl, unit)}, ${percent} percent`}
              />
              <View style={styles.stats}>
                <Text variant="overline" tone="tertiary">
                  Drunk today
                </Text>
                <View style={styles.totalRow}>
                  <RollingNumber
                    value={formatVolume(todayTotalMl, unit, false)}
                    fontSize={(bottleWidth >= 140 ? 38 : 34) - (todayTotalMl >= 10_000 ? 6 : 0)}
                    color={colors.text}
                    accessibilityLabel={formatVolume(todayTotalMl, unit)}
                  />
                  <Text variant="headline" tone="secondary" style={styles.totalUnit}>
                    {unit}
                  </Text>
                </View>
                <Text variant="callout" tone="secondary">
                  of {formatVolume(goalMl, unit)} goal
                </Text>

                <View
                  style={[
                    styles.percentPill,
                    { backgroundColor: met ? colors.successSoft : colors.track },
                  ]}
                >
                  <RollingNumber
                    value={String(percent)}
                    fontSize={17}
                    color={met ? colors.success : colors.text}
                    accessibilityLabel={`${percent} percent`}
                  />
                  <Text variant="headline" style={{ color: met ? colors.success : colors.text }}>
                    %
                  </Text>
                </View>

                <View style={styles.statusRow}>
                  <Ionicons
                    name={met ? 'checkmark-circle' : 'flag-outline'}
                    size={16}
                    color={met ? colors.success : colors.textSecondary}
                  />
                  <Text variant="caption" tone={met ? 'success' : 'secondary'} style={styles.flex}>
                    {statusText}
                  </Text>
                </View>
              </View>
            </View>
          </GlassCard>
          <Celebration
            burstKey={burstKey}
            originX={CARD_PADDING + g.W / 2}
            originY={CARD_PADDING + g.bodyTop}
          />
        </View>
      }
    >
      <View style={styles.section}>
        <Text variant="overline" tone="tertiary">
          Add a drink
        </Text>
        <View style={styles.cups} onLayout={(e) => setCupsWidth(e.nativeEvent.layout.width)}>
          {cups.map((ml) => (
            <View
              key={ml}
              style={[styles.cupWrap, { flexBasis: cupBasis(cups.length, cupsWidth) }]}
            >
              <CupButton
                ml={ml}
                unit={unit}
                largest={Math.max(...cups)}
                onPress={() => onAdd(ml)}
              />
            </View>
          ))}
        </View>
      </View>

      <DrinkList entries={todayEntries} unit={unit} onRemove={onRemove} />
    </Screen>
  );
}

/**
 * Up to four cups share one row; five or six split into two even rows (3 + 2, 3 + 3), and
 * a narrow landscape pane evens out four as 2 + 2 (see `cupsPerRow`). The basis leaves
 * room for the gaps, and flexGrow then fills each row edge to edge.
 */
function cupBasis(count: number, rowWidth: number): `${number}%` {
  const perRow = cupsPerRow(count, rowWidth, CUP_MIN, space.md);
  return `${Math.floor(100 / perRow) - 5}%`;
}

function StreakChip({ days }: { days: number }) {
  const { colors } = useTheme();
  return (
    <GlassCard
      padding={0}
      radius={radius.pill}
      accessible
      accessibilityLabel={`${days}-day streak`}
    >
      <View style={styles.streak}>
        <Ionicons name="flame" size={16} color={colors.warning} />
        <Text variant="caption">{days}-day streak</Text>
      </View>
    </GlassCard>
  );
}

function CupButton({
  ml,
  unit,
  largest,
  onPress,
}: {
  ml: number;
  unit: Unit;
  largest: number;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  // The smallest cup still shows some water; the largest is nearly full.
  const level = Math.round(30 + (ml / largest) * 55);
  return (
    // The spoken name contains the visible "150 ml", so voice control can say what it sees.
    <PressableScale onPress={onPress} accessibilityLabel={`Add ${formatVolume(ml, unit)}`}>
      <GlassCard padding={0} radius={radius.lg}>
        <View style={styles.cup}>
          <View style={[styles.glass, { borderColor: colors.accent }]}>
            <View
              style={[
                styles.glassWater,
                {
                  height: `${level}%`,
                  backgroundColor: colors.water.mid,
                  borderTopColor: colors.water.surface,
                },
              ]}
            />
          </View>
          <View style={styles.cupValue}>
            <Text variant="headline" style={styles.tabular} numberOfLines={1}>
              {formatVolume(ml, unit, false)}
            </Text>
            {/* A real space, not only the row's gap, so the page text reads "150 ml". */}
            <Text variant="caption" tone="secondary">
              {` ${unit}`}
            </Text>
          </View>
        </View>
        <View style={[styles.cupBadge, { backgroundColor: colors.accentFill }]}>
          <Ionicons name="add" size={14} color={colors.onAccent} />
        </View>
      </GlassCard>
    </PressableScale>
  );
}

function DrinkList({
  entries,
  unit,
  onRemove,
}: {
  entries: DrinkEntry[];
  unit: Unit;
  onRemove: (entry: DrinkEntry) => void;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const showDrop = width === 0 || width >= LIST_ICON_MIN;
  const newestFirst = [...entries].reverse();
  return (
    <GlassCard padding={0} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.listHeader}>
        <Text variant="headline">Today’s drinks</Text>
        {entries.length > 0 ? (
          <Text variant="caption" tone="secondary">
            {entries.length} {entries.length === 1 ? 'drink' : 'drinks'}
          </Text>
        ) : null}
      </View>
      {newestFirst.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="water-outline" size={28} color={colors.textTertiary} />
          <Text variant="callout" tone="secondary" style={styles.center}>
            Nothing logged yet.{'\n'}Tap a cup above to log your first drink.
          </Text>
        </View>
      ) : (
        newestFirst.map((entry, i) => (
          <Animated.View
            key={entry.id}
            entering={FadeIn.duration(200)}
            style={[
              styles.entry,
              i > 0 && {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: colors.glassBorder,
              },
            ]}
          >
            <Text
              variant="callout"
              tone="secondary"
              style={[styles.entryTime, { fontVariant: ['tabular-nums'] }]}
              numberOfLines={1}
            >
              {formatTime(entry.ts)}
            </Text>
            {showDrop ? <Ionicons name="water" size={16} color={colors.accent} /> : null}
            <Text variant="callout" style={styles.flex}>
              {formatVolume(entry.ml, unit)}
            </Text>
            <PressableScale
              onPress={() => onRemove(entry)}
              accessibilityLabel={`Delete ${formatVolume(entry.ml, unit)} at ${formatTime(entry.ts)}`}
              hitSlop={4}
              style={styles.deleteButton}
            >
              <Ionicons name="close-circle" size={22} color={colors.textTertiary} />
            </PressableScale>
          </Animated.View>
        ))
      )}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  hero: { zIndex: 2 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  stats: { flex: 1, gap: space.xs },
  totalRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.xs, marginTop: space.xs },
  totalUnit: { marginBottom: 8 },
  percentPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    marginTop: space.sm,
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.sm },
  section: { gap: space.sm },
  cups: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  cupWrap: { flexGrow: 1, minWidth: CUP_MIN },
  cup: {
    alignItems: 'center',
    gap: space.sm,
    paddingTop: space.lg,
    paddingBottom: space.md,
    paddingHorizontal: space.sm,
  },
  // A tumbler with an open top: the water level shows the cup's size.
  glass: {
    width: 24,
    height: 32,
    borderWidth: 2,
    borderTopWidth: 0,
    borderBottomLeftRadius: 7,
    borderBottomRightRadius: 7,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  glassWater: { width: '100%', borderTopWidth: 2 },
  cupValue: { flexDirection: 'row', alignItems: 'baseline' },
  tabular: { fontVariant: ['tabular-nums'] },
  cupBadge: {
    position: 'absolute',
    top: space.sm,
    right: space.sm,
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    paddingBottom: space.sm,
  },
  empty: { alignItems: 'center', gap: space.sm, padding: space.xxl },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.xl,
    paddingRight: space.sm,
    minHeight: HIT + 8,
  },
  entryTime: { minWidth: 56 },
  deleteButton: {
    width: HIT,
    height: HIT,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
