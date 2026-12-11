import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fitsColumns, landscapeContentWidth } from '../../lib/layout';
import { space } from '../../theme/tokens';
import { useViewport } from './Viewport';

/**
 * Two runs of a screen's cards. Portrait: one after the other, spaced by the screen's own
 * gap. Landscape: side by side, each as tall as its content, when each column gets at
 * least `min` (a settings row with a stepper or the interval control needs about 320 pt);
 * on a narrower phone they stay one column. Pass each run as a fragment so that, stacked,
 * its cards sit directly in the screen's column.
 */
export function Columns({
  left,
  right,
  min = 320,
}: {
  left: React.ReactNode;
  right: React.ReactNode;
  min?: number;
}) {
  const insets = useSafeAreaInsets();
  const { width, landscape } = useViewport();
  if (!landscape || !fitsColumns(landscapeContentWidth(width, insets), min)) {
    return (
      <>
        {left}
        {right}
      </>
    );
  }
  return (
    <View style={styles.row}>
      <View style={styles.column}>{left}</View>
      <View style={styles.column}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.lg },
  column: { flex: 1, minWidth: 0, gap: space.lg },
});
