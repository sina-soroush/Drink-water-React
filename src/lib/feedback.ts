import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const enabled = Platform.OS !== 'web';

/** Haptics in one place, so every screen uses the same vocabulary and web stays silent. */
export const haptic = {
  tap: () => enabled && void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  splash: () => enabled && void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft),
  remove: () => enabled && void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  select: () => enabled && void Haptics.selectionAsync(),
  success: () =>
    enabled && void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  warning: () =>
    enabled && void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
};
