import { useEffect } from 'react';

import { useHydration } from '../store/HydrationProvider';
import { remindersSupported, syncReminders } from './reminders';

/** Keeps scheduled notifications in step with the reminder settings. Renders nothing. */
export function ReminderSync() {
  const { reminders } = useHydration().settings;
  const { enabled, intervalMin, startHour, endHour } = reminders;

  useEffect(() => {
    if (!remindersSupported) return;
    syncReminders({ enabled, intervalMin, startHour, endHour }).catch((error: unknown) => {
      console.warn('Could not schedule reminders', error);
    });
  }, [enabled, intervalMin, startHour, endHour]);

  return null;
}
