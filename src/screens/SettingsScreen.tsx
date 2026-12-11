import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import React, { isValidElement, useState } from 'react';
import { Linking, StyleSheet, Switch, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Columns } from '../components/ui/Columns';
import { GlassCard } from '../components/ui/GlassCard';
import { PressableScale } from '../components/ui/PressableScale';
import { Screen } from '../components/ui/Screen';
import { SegmentedControl, type Segment } from '../components/ui/SegmentedControl';
import { Stepper } from '../components/ui/Stepper';
import { Text } from '../components/ui/Text';
import { confirm } from '../lib/confirm';
import { haptic } from '../lib/feedback';
import {
  CUP_MAX_ML,
  CUP_MIN_ML,
  formatVolume,
  GOAL_MAX_ML,
  GOAL_MIN_ML,
  goalStepMl,
  ozToMl,
  parseCupInput,
  type Unit,
} from '../lib/units';
import { remindersSupported, requestReminderPermission } from '../notifications/reminders';
import { useHydration } from '../store/HydrationProvider';
import {
  MAX_CUPS,
  REMINDER_INTERVALS,
  type ReminderInterval,
  type ThemeMode,
} from '../store/types';
import { useTheme } from '../theme/ThemeProvider';
import { HIT, radius, space } from '../theme/tokens';

const REPO_URL = 'https://github.com/sina-soroush/Drink-water-React';

type IconName = keyof typeof Ionicons.glyphMap;

const ICON_SIZE = 20;

const THEME_SEGMENTS: Segment<ThemeMode>[] = [
  { value: 'light', label: 'Light', icon: 'sunny' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
  {
    value: 'auto',
    label: 'Auto',
    icon: 'phone-portrait-outline',
    accessibilityLabel: 'Match system',
  },
];

const UNIT_SEGMENTS: Segment<Unit>[] = [
  { value: 'ml', label: 'ml', accessibilityLabel: 'Millilitres' },
  { value: 'oz', label: 'oz', accessibilityLabel: 'US fluid ounces' },
];

const INTERVAL_SEGMENTS: Segment<ReminderInterval>[] = REMINDER_INTERVALS.map((m) => ({
  value: m,
  label: `${m / 60}h`,
  accessibilityLabel: `Every ${m} minutes`,
}));

const GOAL_PRESETS: Record<Unit, number[]> = {
  ml: [1500, 2000, 2500, 3000],
  oz: [48, 64, 80, 96].map((oz) => Math.round(ozToMl(oz))),
};

export function SettingsScreen() {
  const { mode, setMode } = useTheme();
  const { settings, goalMl, setGoal, updateSettings, resetAll, entries } = useHydration();
  const { unit } = settings;
  const step = goalStepMl(unit);

  const onReset = async () => {
    const ok = await confirm({
      title: 'Delete all history?',
      message: `This removes all ${entries.length} logged drinks. Your goal, cups and settings stay. This can’t be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok) {
      resetAll();
      haptic.warning();
    }
  };

  return (
    <Screen title="Settings">
      {/* Landscape: two columns of groups, so the page is half as long. */}
      <Columns
        left={
          <>
            <Group title="Hydration">
              <Row
                icon="flag"
                label="Daily goal"
                detail={`About ${Math.round(goalMl / 250)} glasses`}
                control={
                  <Stepper
                    size="compact"
                    label="daily goal"
                    value={goalMl}
                    min={GOAL_MIN_ML}
                    max={GOAL_MAX_ML}
                    valueText={formatVolume(goalMl, unit)}
                    canDecrement={goalMl - step >= GOAL_MIN_ML}
                    canIncrement={goalMl + step <= GOAL_MAX_ML}
                    onDecrement={() => {
                      haptic.select();
                      setGoal(goalMl - step);
                    }}
                    onIncrement={() => {
                      haptic.select();
                      setGoal(goalMl + step);
                    }}
                  />
                }
              >
                <View
                  accessibilityRole="radiogroup"
                  accessibilityLabel="Goal presets"
                  style={styles.presets}
                >
                  {GOAL_PRESETS[unit].map((preset) => (
                    <PresetChip
                      key={preset}
                      // The unit is on the stepper right above, so the chips show the number alone.
                      label={formatVolume(preset, unit, false)}
                      accessibilityLabel={formatVolume(preset, unit)}
                      selected={Math.abs(preset - goalMl) < 2}
                      onPress={() => {
                        haptic.select();
                        setGoal(preset);
                      }}
                    />
                  ))}
                </View>
              </Row>
              <CupsRow />
            </Group>

            {remindersSupported ? (
              <RemindersGroup />
            ) : (
              <Group title="Reminders">
                <Row
                  icon="notifications"
                  label="Reminders"
                  detail="Reminders use your phone’s notifications, so they’re available in the iOS and Android app, not in this web demo."
                />
              </Group>
            )}
          </>
        }
        right={
          <>
            <Group title="Preferences">
              <Row icon="color-palette" label="Theme">
                <SegmentedControl
                  accessibilityLabel="Theme"
                  segments={THEME_SEGMENTS}
                  value={mode}
                  onChange={(m) => {
                    haptic.select();
                    setMode(m);
                  }}
                />
              </Row>
              <Row
                icon="swap-horizontal"
                label="Units"
                control={
                  <View style={styles.unitControl}>
                    <SegmentedControl
                      accessibilityLabel="Volume unit"
                      segments={UNIT_SEGMENTS}
                      value={unit}
                      onChange={(u) => {
                        haptic.select();
                        updateSettings({ unit: u });
                      }}
                    />
                  </View>
                }
              />
            </Group>

            <Group title="Data" footer="Everything stays on this device. Nothing is uploaded.">
              <PressableScale onPress={onReset} disabled={entries.length === 0} pressedScale={0.98}>
                <Row
                  icon="trash-outline"
                  tone="danger"
                  label="Delete all history"
                  detail={
                    entries.length === 0
                      ? 'Nothing logged yet'
                      : `${entries.length} ${entries.length === 1 ? 'drink' : 'drinks'} logged`
                  }
                />
              </PressableScale>
            </Group>

            <AboutFooter />
          </>
        }
      />
    </Screen>
  );
}

/** A kicker over one edge-to-edge glass card whose rows are split by hairlines. */
function Group({
  title,
  footer,
  children,
}: {
  title: string;
  footer?: string;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  const rows = React.Children.toArray(children);
  return (
    <View style={styles.group}>
      <Text variant="overline" tone="tertiary" accessibilityRole="header">
        {title}
      </Text>
      <GlassCard padding={0}>
        {rows.map((row, i) => (
          <View
            key={isValidElement(row) && row.key != null ? row.key : i}
            style={
              i > 0 && {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: colors.glassBorder,
              }
            }
          >
            {row}
          </View>
        ))}
      </GlassCard>
      {footer ? (
        <Text variant="caption" tone="tertiary">
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * One setting: icon, label and an optional detail line, with a small control at the end
 * (`control`) and/or a full-width editor underneath (`children`).
 */
function Row({
  icon,
  label,
  detail,
  tone = 'primary',
  inset,
  control,
  children,
}: {
  icon?: IconName;
  label: string;
  detail?: string;
  tone?: 'primary' | 'danger';
  /** No icon, but line the label up with the rows that have one. */
  inset?: boolean;
  control?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View>
      <View style={styles.row}>
        {icon ? (
          <Ionicons
            name={icon}
            size={ICON_SIZE}
            color={tone === 'danger' ? colors.danger : colors.accent}
          />
        ) : inset ? (
          <View style={styles.iconSlot} />
        ) : null}
        <View style={styles.rowText}>
          <Text variant="callout" tone={tone}>
            {label}
          </Text>
          {detail ? (
            <Text variant="caption" tone="secondary">
              {detail}
            </Text>
          ) : null}
        </View>
        {control}
      </View>
      {children ? <View style={styles.rowBody}>{children}</View> : null}
    </View>
  );
}

function PresetChip({
  label,
  accessibilityLabel,
  selected,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  // PressableScale styles its inner view, so the flex sizing goes on a wrapper.
  return (
    <View style={styles.presetWrap}>
      <PressableScale
        onPress={onPress}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        aria-checked={selected}
        accessibilityLabel={accessibilityLabel}
        style={[styles.preset, { backgroundColor: selected ? colors.accentFill : colors.track }]}
      >
        <Text
          variant="caption"
          tone={selected ? 'onAccent' : 'primary'}
          numberOfLines={1}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {label}
        </Text>
      </PressableScale>
    </View>
  );
}

function CupsRow() {
  const { colors } = useTheme();
  const { settings, updateSettings } = useHydration();
  const { cups, unit } = settings;
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const full = cups.length >= MAX_CUPS;

  const close = () => {
    setAdding(false);
    setDraft('');
    setError(null);
  };

  const add = () => {
    const ml = parseCupInput(draft, unit);
    if (ml == null) {
      setError(
        `Enter a size between ${formatVolume(CUP_MIN_ML, unit)} and ${formatVolume(CUP_MAX_ML, unit)}.`,
      );
      haptic.warning();
      return;
    }
    if (cups.some((c) => Math.abs(c - ml) < 5)) {
      setError(`You already have a ${formatVolume(ml, unit)} cup.`);
      haptic.warning();
      return;
    }
    updateSettings({ cups: [...cups, ml].sort((a, b) => a - b) });
    close();
    haptic.tap();
  };

  const remove = (ml: number) => {
    updateSettings({ cups: cups.filter((c) => c !== ml) });
    haptic.remove();
  };

  return (
    <Row
      icon="beaker"
      label="Cup sizes"
      detail={`The buttons on the Today tab, up to ${MAX_CUPS}.`}
    >
      <View style={styles.chips}>
        {cups.map((ml) => (
          <View key={ml} style={[styles.cupChip, { backgroundColor: colors.track }]}>
            <Text variant="callout" style={{ fontVariant: ['tabular-nums'] }}>
              {formatVolume(ml, unit)}
            </Text>
            <PressableScale
              onPress={() => remove(ml)}
              disabled={cups.length <= 1}
              accessibilityLabel={`Remove ${formatVolume(ml, unit)} cup`}
              hitSlop={6}
              style={styles.cupRemove}
            >
              <Ionicons name="close" size={16} color={colors.textSecondary} />
            </PressableScale>
          </View>
        ))}
        {!full && !adding ? (
          <PressableScale
            onPress={() => setAdding(true)}
            accessibilityLabel="Add a cup size"
            style={[styles.cupChip, styles.addChip, { backgroundColor: colors.track }]}
          >
            <Ionicons name="add" size={18} color={colors.accent} />
            <Text variant="callout">Add</Text>
          </PressableScale>
        ) : null}
      </View>
      {adding ? (
        <Animated.View entering={FadeIn.duration(200)} style={styles.addRow}>
          <TextInput
            autoFocus
            value={draft}
            onChangeText={(t) => {
              setDraft(t);
              if (error) setError(null);
            }}
            onSubmitEditing={add}
            onKeyPress={(e) => {
              if (e.nativeEvent.key === 'Escape') close();
            }}
            keyboardType="decimal-pad"
            returnKeyType="done"
            placeholder={unit === 'ml' ? 'Size, e.g. 400' : 'Size, e.g. 12'}
            placeholderTextColor={colors.textTertiary}
            accessibilityLabel={`New cup size in ${unit === 'ml' ? 'millilitres' : 'ounces'}`}
            style={[
              styles.input,
              {
                color: colors.text,
                backgroundColor: colors.track,
                borderColor: error ? colors.danger : 'transparent',
              },
            ]}
          />
          <PressableScale
            onPress={add}
            disabled={draft.trim() === ''}
            accessibilityLabel="Save cup size"
            style={[styles.addButton, { backgroundColor: colors.accentFill }]}
          >
            <Text variant="callout" tone="onAccent">
              Add
            </Text>
          </PressableScale>
          <PressableScale
            onPress={close}
            accessibilityLabel="Cancel"
            style={[styles.iconButton, { backgroundColor: colors.track }]}
          >
            <Ionicons name="close" size={20} color={colors.text} />
          </PressableScale>
        </Animated.View>
      ) : null}
      {error ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </Row>
  );
}

function RemindersGroup() {
  const { colors } = useTheme();
  const { settings, updateSettings } = useHydration();
  const { reminders } = settings;
  const [denied, setDenied] = useState(false);

  const setReminders = (patch: Partial<typeof reminders>) =>
    updateSettings({ reminders: { ...reminders, ...patch } });

  const toggle = async (enabled: boolean) => {
    if (enabled) {
      const granted = await requestReminderPermission();
      setDenied(!granted);
      if (!granted) return;
    }
    haptic.select();
    setReminders({ enabled });
  };

  const hour = (h: number) => `${String(h).padStart(2, '0')}:00`;

  return (
    <Group title="Reminders">
      <Row
        icon="notifications"
        label="Remind me to drink"
        detail="A gentle nudge during the day."
        control={
          <Switch
            value={reminders.enabled}
            onValueChange={toggle}
            trackColor={{ true: colors.accentFill, false: colors.track }}
            accessibilityLabel="Remind me to drink"
          />
        }
      >
        {denied ? (
          <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
            Notifications are turned off for this app. Turn them on in your phone’s Settings, then
            try again.
          </Text>
        ) : null}
      </Row>
      {reminders.enabled ? (
        <Animated.View entering={FadeIn.duration(200)}>
          <Row
            inset
            label="Every"
            control={
              <View style={styles.intervalControl}>
                <SegmentedControl
                  accessibilityLabel="Reminder interval"
                  segments={INTERVAL_SEGMENTS}
                  value={reminders.intervalMin}
                  onChange={(intervalMin) => setReminders({ intervalMin })}
                />
              </View>
            }
          />
          <Row
            inset
            label="From"
            control={
              <Stepper
                size="compact"
                label="first reminder"
                value={reminders.startHour}
                min={0}
                max={reminders.endHour - 1}
                valueText={hour(reminders.startHour)}
                canDecrement={reminders.startHour > 0}
                canIncrement={reminders.startHour < reminders.endHour - 1}
                onDecrement={() => setReminders({ startHour: reminders.startHour - 1 })}
                onIncrement={() => setReminders({ startHour: reminders.startHour + 1 })}
              />
            }
          />
          <Row
            inset
            label="Until"
            control={
              <Stepper
                size="compact"
                label="last reminder"
                value={reminders.endHour}
                min={reminders.startHour + 1}
                max={23}
                valueText={hour(reminders.endHour)}
                canDecrement={reminders.endHour > reminders.startHour + 1}
                canIncrement={reminders.endHour < 23}
                onDecrement={() => setReminders({ endHour: reminders.endHour - 1 })}
                onIncrement={() => setReminders({ endHour: reminders.endHour + 1 })}
              />
            }
          />
        </Animated.View>
      ) : null}
    </Group>
  );
}

/** Sits on the bare gradient, so it uses text tones only (accent is checked on glass alone). */
function AboutFooter() {
  const { colors } = useTheme();
  const version = Constants.expoConfig?.version ?? '3.0.0';
  return (
    <View style={styles.about}>
      <Ionicons name="water" size={22} color={colors.textSecondary} />
      <Text variant="callout" tone="secondary">
        Hydration {version}
      </Text>
      <Text variant="caption" tone="tertiary" style={styles.center}>
        Expo SDK 54 · React Native 0.81 · TypeScript · Reanimated 4
      </Text>
      <PressableScale
        onPress={() => void Linking.openURL(REPO_URL)}
        accessibilityRole="link"
        accessibilityLabel="Source code on GitHub"
        style={styles.link}
      >
        <Ionicons name="logo-github" size={16} color={colors.text} />
        <Text variant="caption" style={styles.underline}>
          Source on GitHub
        </Text>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  underline: { textDecorationLine: 'underline' },
  group: { gap: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: HIT + 12,
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
  },
  iconSlot: { width: ICON_SIZE },
  rowText: { flex: 1, gap: 2 },
  rowBody: { paddingHorizontal: space.xl, paddingBottom: space.lg, gap: space.md },
  unitControl: { width: 120 },
  intervalControl: { width: 188 },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  // Four presets share one row down to a 360 pt phone, and wrap at large text sizes.
  presetWrap: { flexGrow: 1, flexBasis: '20%', minWidth: 56 },
  preset: {
    minHeight: HIT - 8,
    paddingHorizontal: space.sm,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  cupChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: space.md,
    borderRadius: radius.pill,
    minHeight: HIT - 4,
  },
  addChip: { gap: space.xs, paddingRight: space.lg },
  cupRemove: { width: HIT - 8, height: HIT - 4, alignItems: 'center', justifyContent: 'center' },
  addRow: { flexDirection: 'row', gap: space.sm },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: HIT,
    borderRadius: radius.md,
    borderWidth: 1.5,
    paddingHorizontal: space.md,
    fontSize: 15,
    fontWeight: '500',
  },
  addButton: {
    minHeight: HIT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
  },
  iconButton: {
    width: HIT,
    height: HIT,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  about: { alignItems: 'center', gap: space.xs, paddingTop: space.sm },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: HIT,
    paddingHorizontal: space.md,
  },
});
