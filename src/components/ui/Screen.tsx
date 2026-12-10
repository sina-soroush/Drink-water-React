import { useIsFocused } from '@react-navigation/native';
import React from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space } from '../../theme/tokens';
import { Text } from './Text';

/** Height the floating tab bar occupies above the bottom inset. */
export const TAB_BAR_SPACE = 92;

type Props = {
  title: string;
  subtitle?: string;
  accessory?: React.ReactNode;
  /** Rendered above the scroll view, e.g. a snackbar. */
  overlay?: React.ReactNode;
  children: React.ReactNode;
};

/** A tab's scroll container: large title header, safe-area padding, room for the tab bar. */
export function Screen({ title, subtitle, accessory, overlay, children }: Props) {
  const insets = useSafeAreaInsets();
  // Tabs stay mounted. On web, react-native-screens is off, so an inactive tab is only
  // aria-hidden and its controls stay in the Tab order: take it out of the page instead.
  const focused = useIsFocused();
  const hidden = Platform.OS === 'web' && !focused;
  return (
    <View style={[styles.flex, hidden && styles.hidden]}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={{
          paddingTop: insets.top + space.lg,
          paddingBottom: insets.bottom + TAB_BAR_SPACE + space.lg,
          paddingHorizontal: space.xl,
          gap: space.lg,
        }}
        showsVerticalScrollIndicator={false}
      >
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
        {children}
      </ScrollView>
      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hidden: { display: 'none' },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  subtitle: { marginTop: 2 },
});
