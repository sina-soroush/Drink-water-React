import { BlurView } from 'expo-blur';
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { radius as radii, space } from '../../theme/tokens';

type Props = ViewProps & {
  style?: StyleProp<ViewStyle>;
  /** Inner padding; 0 for edge-to-edge content. */
  padding?: number;
  radius?: number;
  strong?: boolean;
  children?: React.ReactNode;
};

/**
 * The one glass surface: blur + tinted fill + hairline border + soft shadow.
 * The fill keeps it readable where native blur is unavailable.
 */
export function GlassCard({
  style,
  padding = space.xl,
  radius = radii.xl,
  strong,
  children,
  ...rest
}: Props) {
  const { colors } = useTheme();
  return (
    <View
      style={[{ borderRadius: radius, boxShadow: `0 10px 30px ${colors.shadow}` }, style]}
      {...rest}
    >
      <View
        style={[
          styles.clip,
          {
            borderRadius: radius,
            borderColor: colors.glassBorder,
            backgroundColor: strong ? colors.glassStrong : colors.glass,
          },
        ]}
      >
        {/* The blur gets its own radius: Chrome does not clip backdrop-filter to a parent's corners. */}
        <BlurView
          tint={colors.blurTint}
          intensity={strong ? 70 : 45}
          style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}
        />
        <View style={{ padding }}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
});
