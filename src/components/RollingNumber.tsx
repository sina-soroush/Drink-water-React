import React from 'react';
import { StyleSheet, View, type TextStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Text } from './ui/Text';

type Props = {
  /** Already formatted, e.g. "1,750" or "8.5". Digits roll; other characters stay put. */
  value: string;
  fontSize: number;
  fontWeight?: TextStyle['fontWeight'];
  color: string;
  accessibilityLabel?: string;
};

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * An odometer. Columns are keyed from the right, so 950 → 1,050 keeps the
 * units, tens and hundreds columns and only adds new ones on the left.
 */
export function RollingNumber({
  value,
  fontSize,
  fontWeight = '800',
  color,
  accessibilityLabel,
}: Props) {
  const lineHeight = Math.round(fontSize * 1.18);
  const textStyle: TextStyle = {
    fontSize,
    lineHeight,
    fontWeight,
    color,
    fontVariant: ['tabular-nums'],
    letterSpacing: -fontSize * 0.03,
  };
  const chars = value.split('');

  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel ?? value}
      style={[styles.row, { height: lineHeight }]}
    >
      {chars.map((char, i) => {
        const key = `${chars.length - i}`;
        return /\d/.test(char) ? (
          <DigitColumn
            key={key}
            digit={Number(char)}
            lineHeight={lineHeight}
            textStyle={textStyle}
          />
        ) : (
          <Text key={key} style={textStyle} maxFontSizeMultiplier={1}>
            {char}
          </Text>
        );
      })}
    </View>
  );
}

function DigitColumn({
  digit,
  lineHeight,
  textStyle,
}: {
  digit: number;
  lineHeight: number;
  textStyle: TextStyle;
}) {
  const reduceMotion = useReducedMotion();
  const style = useAnimatedStyle(
    () => ({
      transform: [
        {
          translateY: reduceMotion
            ? withTiming(-digit * lineHeight, { duration: 0 })
            : withSpring(-digit * lineHeight, { damping: 20, stiffness: 180, mass: 0.8 }),
        },
      ],
    }),
    [digit, lineHeight, reduceMotion],
  );
  return (
    <View
      style={{ height: lineHeight, overflow: 'hidden' }}
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={style}>
        {DIGITS.map((d) => (
          <Text key={d} style={textStyle} maxFontSizeMultiplier={1}>
            {d}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
});
