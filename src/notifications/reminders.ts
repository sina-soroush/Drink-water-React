import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { ReminderSettings } from '../store/types';

/** Local notifications need a phone; the web demo hides the whole section. */
export const remindersSupported = Platform.OS === 'ios' || Platform.OS === 'android';

const CHANNEL_ID = 'reminders';

const MESSAGES = [
  'A few sips now keep the afternoon slump away.',
  'Your bottle misses you. Time for a glass of water.',
  'Quick water break? Your future self says thanks.',
  'Stay on track: log a drink when you have one.',
] as const;

if (remindersSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/** The times of day reminders fire, in minutes after midnight. */
export function reminderTimes({ startHour, endHour, intervalMin }: ReminderSettings): number[] {
  const times: number[] = [];
  for (let m = startHour * 60; m <= endHour * 60; m += intervalMin) times.push(m);
  return times;
}

export async function requestReminderPermission(): Promise<boolean> {
  if (!remindersSupported) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/** Replaces every scheduled reminder with the current settings. Safe to call repeatedly. */
export async function syncReminders(settings: ReminderSettings): Promise<void> {
  if (!remindersSupported) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!settings.enabled) return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Hydration reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  await Promise.all(
    reminderTimes(settings).map((minutes, i) =>
      Notifications.scheduleNotificationAsync({
        content: { title: 'Time to drink some water 💧', body: MESSAGES[i % MESSAGES.length]! },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: Math.floor(minutes / 60),
          minute: minutes % 60,
          channelId: CHANNEL_ID,
        },
      }),
    ),
  );
}
