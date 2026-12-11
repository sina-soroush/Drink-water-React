import { LinearGradient } from 'expo-linear-gradient';
import React, { useMemo } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ViewportContext } from './ui/Viewport';

const ASPECT = 19.5 / 9;
const BEZEL = 12;
/** A window shorter than this on either side (a phone, or a small window) gets the app itself. */
const MIN_FRAME_SIDE = 500;

/**
 * A desktop browser: a mouse or trackpad drives it. Phones and tablets report a coarse
 * pointer in either orientation, so turning one sideways never brings the frame back.
 */
const finePointer =
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(pointer: fine)').matches;

/** Web-only: shows the app inside a phone frame on desktop browsers for the live demo. */
export function IPhoneFrame({ children }: { children: React.ReactNode }) {
  const { width, height } = useWindowDimensions();
  const framed = finePointer && Math.min(width, height) >= MIN_FRAME_SIDE;

  let frameWidth = Math.min(430, width * 0.95);
  let frameHeight = frameWidth * ASPECT;
  if (frameHeight > height * 0.95) {
    frameHeight = height * 0.95;
    frameWidth = frameHeight / ASPECT;
  }
  const screenWidth = frameWidth - BEZEL * 2;
  const screenHeight = frameHeight - BEZEL * 2;
  // The app inside the frame is a portrait phone, whatever shape the window is.
  const screen = useMemo(
    () => ({ width: screenWidth, height: screenHeight }),
    [screenWidth, screenHeight],
  );

  if (!framed) return <>{children}</>;

  return (
    <View style={styles.page}>
      <LinearGradient
        colors={['#05081A', '#0E1633', '#1B2A50']}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      <View style={[styles.frame, { width: frameWidth, height: frameHeight }]}>
        <View style={styles.screen}>
          <ViewportContext.Provider value={screen}>{children}</ViewportContext.Provider>
        </View>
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
