import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { BottleFocusProvider } from '../components/bottle/BottleFocus';
import { GoalFloodProvider } from '../components/GoalFlood';
import { HistoryScreen } from '../screens/HistoryScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { useTheme } from '../theme/ThemeProvider';
import { GlassTabBar } from './GlassTabBar';

export type TabParamList = {
  Today: undefined;
  History: undefined;
  Settings: undefined;
};

const Tab = createBottomTabNavigator<TabParamList>();

/**
 * One gradient behind every tab, so switching tabs never flashes a background.
 * The full-screen bottle is drawn above the tabs and the tab bar, and the goal flood
 * above everything.
 */
export function RootNavigator() {
  const { colors, isDark } = useTheme();

  const navTheme = useMemo<Theme>(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: 'transparent',
        card: 'transparent',
        primary: colors.accent,
        text: colors.text,
      },
    };
  }, [isDark, colors]);

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={colors.background}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      <GoalFloodProvider>
        <BottleFocusProvider>
          <NavigationContainer
            theme={navTheme}
            documentTitle={{ formatter: (_, route) => `${route?.name ?? 'Today'} · Hydration` }}
          >
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <Tab.Navigator
              tabBar={(props) => <GlassTabBar {...props} />}
              screenOptions={{
                headerShown: false,
                animation: 'fade',
                sceneStyle: { backgroundColor: 'transparent' },
              }}
            >
              <Tab.Screen name="Today" component={HomeScreen} />
              <Tab.Screen name="History" component={HistoryScreen} />
              <Tab.Screen name="Settings" component={SettingsScreen} />
            </Tab.Navigator>
          </NavigationContainer>
        </BottleFocusProvider>
      </GoalFloodProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
