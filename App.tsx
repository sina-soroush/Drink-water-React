import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { IPhoneFrame } from './src/components/IPhoneFrame';
import { RootNavigator } from './src/navigation/RootNavigator';
import { ReminderSync } from './src/notifications/ReminderSync';
import { HydrationProvider } from './src/store/HydrationProvider';
import { ThemeProvider } from './src/theme/ThemeProvider';

export default function App() {
  return (
    <IPhoneFrame>
      <SafeAreaProvider>
        <HydrationProvider>
          <ThemeProvider>
            <ReminderSync />
            <RootNavigator />
          </ThemeProvider>
        </HydrationProvider>
      </SafeAreaProvider>
    </IPhoneFrame>
  );
}
