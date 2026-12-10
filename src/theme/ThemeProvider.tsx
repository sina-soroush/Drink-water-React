import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { useHydration } from '../store/HydrationProvider';
import type { ThemeMode } from '../store/types';
import { darkPalette, lightPalette, type Palette } from './tokens';

interface ThemeValue {
  colors: Palette;
  isDark: boolean;
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const scheme = useColorScheme();
  const { settings, updateSettings } = useHydration();
  const mode = settings.theme;
  const isDark = mode === 'dark' || (mode === 'auto' && scheme === 'dark');

  const value = useMemo<ThemeValue>(
    () => ({
      colors: isDark ? darkPalette : lightPalette,
      isDark,
      mode,
      setMode: (next) => updateSettings({ theme: next }),
    }),
    [isDark, mode, updateSettings],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
