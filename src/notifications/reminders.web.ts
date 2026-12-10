import type { ReminderSettings } from '../store/types';

// Web build: no local notifications, and expo-notifications is never loaded
// (importing it on web registers a push-token listener and logs a warning).
export const remindersSupported = false;

export function reminderTimes(_settings: ReminderSettings): number[] {
  return [];
}

export async function requestReminderPermission(): Promise<boolean> {
  return false;
}

export async function syncReminders(_settings: ReminderSettings): Promise<void> {}
