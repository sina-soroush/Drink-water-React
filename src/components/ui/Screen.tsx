import { useIsFocused } from '@react-navigation/native';
import React from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { leadPaneWidth, railSpace } from '../../lib/layout';
import { space } from '../../theme/tokens';
import { Text } from './Text';
import { useViewport } from './Viewport';

/** Height the floating tab bar occupies above the bottom inset. */
export const TAB_BAR_SPACE = 92;

type Props = {
  title: string;
  subtitle?: string;
  accessory?: React.ReactNode;
  /** Rendered above the scroll view, e.g. a snackbar. */
  overlay?: React.ReactNode;
  /**
   * The screen's lead content (Today's bottle card, History's chart). Portrait: it comes
   * first, under the header. Landscape: it goes in a left pane under the header, and
   * `children` scroll on their own in the right pane.
   */
  side?: React.ReactNode;
  /**
   * Landscape: the narrowest the right pane may be. On a phone too narrow for both panes
   * the screen stays one column beside the rail.
   */
  minMainWidth?: number;
  children: React.ReactNode;
};

/**
 * A tab's scroll container: large title header, safe-area padding, and room for the tab
 * bar (at the bottom in portrait, the side rail in landscape).
 */
export function Screen({
  title,
  subtitle,
  accessory,
  overlay,
  side,
  minMainWidth = 280,
  children,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width, landscape } = useViewport();
  // Tabs stay mounted. On web, react-native-screens is off, so an inactive tab is only
  // aria-hidden and its controls stay in the Tab order: take it out of the page instead.
  const focused = useIsFocused();
  const hidden = Platform.OS === 'web' && !focused;

  const left = insets.left + (landscape ? railSpace(width) : space.xl);
  const right = insets.right + space.xl;
  const top = insets.top + space.lg;
  const bottom = insets.bottom + (landscape ? space.lg : TAB_BAR_SPACE + space.lg);

  const header = (
    <View style={styles.header}>
      <View style={styles.flex}>
        <Text variant="largeTitle" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="callout" tone="secondary" style={styles.subtitle}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {accessory}
    </View>
  );

  const pane = landscape && side ? leadPaneWidth(width - left - right, minMainWidth) : null;
  let body: React.ReactNode;
  if (pane != null) {
    body = (
      <View style={styles.panes}>
        <ScrollView
          style={{ width: left + pane, flexGrow: 0 }}
          contentContainerStyle={[
            styles.column,
            { paddingTop: top, paddingBottom: bottom, paddingLeft: left },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {header}
          {side}
        </ScrollView>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.column,
            { paddingTop: top, paddingBottom: bottom, paddingLeft: space.lg, paddingRight: right },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </View>
    );
  } else {
    body = (
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.column,
          { paddingTop: top, paddingBottom: bottom, paddingLeft: left, paddingRight: right },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {header}
        {side}
        {children}
      </ScrollView>
    );
  }

  return (
    <View style={[styles.flex, hidden && styles.hidden]}>
      {body}
      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hidden: { display: 'none' },
  panes: { flex: 1, flexDirection: 'row' },
  column: { gap: space.lg },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  subtitle: { marginTop: 2 },
});
