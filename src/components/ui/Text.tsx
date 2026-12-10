import React from 'react';
import { Text as RNText, type TextProps } from 'react-native';

import { useTheme } from '../../theme/ThemeProvider';
import { type } from '../../theme/tokens';

type Variant = keyof typeof type;
type Tone = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'success' | 'danger' | 'onAccent';

type Props = TextProps & { variant?: Variant; tone?: Tone };

/** Themed text: every string in the app goes through a typography role and a tone. */
export function Text({ variant = 'body', tone = 'primary', style, ...rest }: Props) {
  const { colors } = useTheme();
  const color = {
    primary: colors.text,
    secondary: colors.textSecondary,
    tertiary: colors.textTertiary,
    accent: colors.accent,
    success: colors.success,
    danger: colors.danger,
    onAccent: colors.onAccent,
  }[tone];
  return <RNText maxFontSizeMultiplier={1.6} style={[type[variant], { color }, style]} {...rest} />;
}
