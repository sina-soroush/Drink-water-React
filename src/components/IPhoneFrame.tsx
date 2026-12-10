import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

const ASPECT = 19.5 / 9;
const BEZEL = 12;
/** Below this width (a phone browser) the app fills the screen instead. */
const MIN_FRAME_WIDTH = 500;

/** Web-only: shows the app inside a phone frame on desktop browsers for the live demo. */
export function IPhoneFrame({ children }: { children: React.ReactNode }) {
  const { width, height } = useWindowDimensions();
  if (Platform.OS !== 'web' || width < MIN_FRAME_WIDTH) return <>{children}</>;

  let frameWidth = Math.min(430, width * 0.95);
  let frameHeight = frameWidth * ASPECT;
  if (frameHeight > height * 0.95) {
    frameHeight = height * 0.95;
    frameWidth = frameHeight / ASPECT;
  }

  return (
    <View style={styles.page}>
      <LinearGradient
        colors={['#05081A', '#0E1633', '#1B2A50']}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      <View style={[styles.frame, { width: frameWidth, height: frameHeight }]}>
        <View style={styles.screen}>{children}</View>
        <View style={[styles.button, styles.power]} />
        <View style={[styles.button, styles.action]} />
        <View style={[styles.button, styles.volumeUp]} />
        <View style={[styles.button, styles.volumeDown]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frame: {
    borderRadius: 56,
    borderWidth: BEZEL,
    borderColor: '#14182A',
    backgroundColor: '#000',
    boxShadow: '0 30px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.08)',
  },
  screen: { flex: 1, borderRadius: 56 - BEZEL, overflow: 'hidden' },
  button: { position: 'absolute', width: 4, borderRadius: 2, backgroundColor: '#14182A' },
  power: { right: -BEZEL - 4, top: '30%', height: 96 },
  action: { left: -BEZEL - 4, top: '16%', height: 32 },
  volumeUp: { left: -BEZEL - 4, top: '24%', height: 60 },
  volumeDown: { left: -BEZEL - 4, top: '34%', height: 60 },
});
